import crypto from 'node:crypto';
import Papa from 'papaparse';
import Transaction from '../models/Transaction.js';
import { AppError } from '../utils/AppError.js';
import { majorToMinor } from '../utils/money.js';
import { getUserCategories } from '../utils/categories.js';
import { categoriseByRules } from './categorisationService.js';
import { categoriseAmbiguousWithAI } from './aiService.js';

const MAX_IMPORT_ROWS = 2000;

const MONTHS = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

/**
 * Validates file content rather than trusting file extensions.
 */
export function validateCsvBuffer(buffer) {
  if (!buffer || buffer.length === 0) {
    throw new AppError('Uploaded CSV file is empty.', 400);
  }

  // Reject binary signatures (null bytes, PDF, ZIP/XLSX, PNG, JPEG)
  const head = buffer.subarray(0, 16);
  if (buffer.includes(0)) {
    throw new AppError('Invalid CSV content: binary file detected.', 400);
  }
  const headStr = head.toString('utf8').trimStart();
  if (
    headStr.startsWith('%PDF-') ||
    headStr.startsWith('PK\x03\x04') ||
    headStr.toLowerCase().startsWith('<!doctype html') ||
    headStr.toLowerCase().startsWith('<html')
  ) {
    throw new AppError('Invalid file format. Please upload a plain-text CSV file.', 400);
  }

  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  const nonEmptyLines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (nonEmptyLines.length < 2) {
    throw new AppError('CSV file must include a header row and at least one transaction row.', 400);
  }

  return text;
}

/**
 * Auto-detects likely SpendWise column mappings from CSV header names.
 */
export function autoDetectMapping(headers = []) {
  const findHeader = (regex) => headers.find((h) => regex.test(h.trim())) || '';

  return {
    date: findHeader(/^(txn\s*date|transaction\s*date|value\s*date|date|posted\s*date)$/i) ||
      findHeader(/date/i),
    description:
      findHeader(/^(description|narration|particulars?|merchant|details|title|memo|remarks?)$/i) ||
      findHeader(/(desc|narrat|partic|merchant|detail|memo)/i),
    debit: findHeader(/^(debit|withdrawal|withdrawals|dr|outflow|debit\s*amount)$/i) ||
      findHeader(/(debit|withdrawal)/i),
    credit: findHeader(/^(credit|deposit|deposits|cr|inflow|credit\s*amount)$/i) ||
      findHeader(/(credit|deposit)/i),
    amount: findHeader(/^(amount|txn\s*amount|transaction\s*amount|value|inr|usd)$/i) ||
      findHeader(/amount/i),
    type: findHeader(/^(type|transaction\s*type|txn\s*type|dr\/cr|cr\/dr)$/i),
    category: findHeader(/^(category|tag|group)$/i),
  };
}

/**
 * Parses common bank statement date formats safely into a UTC Date.
 */
export function parseFlexibleDate(raw) {
  if (!raw) return null;
  const str = String(raw).trim();
  if (!str) return null;

  // YYYY-MM-DD or YYYY/MM/DD (optionally with time)
  let m = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    return buildValidatedUtcDate(year, month, day);
  }

  // DD/MM/YYYY or DD-MM-YYYY (Indian & international bank standard)
  m = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const first = Number(m[1]);
    const second = Number(m[2]);
    const year = Number(m[3]);
    // If first <= 12 and second > 12, interpret as MM/DD/YYYY; otherwise DD/MM/YYYY
    if (first <= 12 && second > 12) {
      return buildValidatedUtcDate(year, first, second);
    }
    return buildValidatedUtcDate(year, second, first);
  }

  // DD MMM YYYY or DD-MMM-YYYY (e.g. 05 Dec 2026)
  m = str.match(/^(\d{1,2})[\s-]([A-Za-z]{3,9})[\s-,]+(\d{4})$/);
  if (m) {
    const day = Number(m[1]);
    const monKey = m[2].slice(0, 3).toLowerCase();
    const year = Number(m[3]);
    if (MONTHS[monKey] !== undefined) {
      return buildValidatedUtcDate(year, MONTHS[monKey] + 1, day);
    }
  }

  // MMM DD, YYYY (e.g. Dec 05, 2026)
  m = str.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/);
  if (m) {
    const monKey = m[1].slice(0, 3).toLowerCase();
    const day = Number(m[2]);
    const year = Number(m[3]);
    if (MONTHS[monKey] !== undefined) {
      return buildValidatedUtcDate(year, MONTHS[monKey] + 1, day);
    }
  }

  return null;
}

function buildValidatedUtcDate(year, month, day) {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(Date.UTC(year, month - 1, day, 12, 0, 0, 0));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
}

function parseAmountCell(raw) {
  if (raw === null || raw === undefined) return null;
  let str = String(raw).trim();
  if (!str || str === '-' || str === '--') return null;

  let isNegative = false;
  if (str.startsWith('(') && str.endsWith(')')) {
    isNegative = true;
    str = str.slice(1, -1).trim();
  }
  if (str.startsWith('-')) {
    isNegative = true;
    str = str.slice(1).trim();
  } else if (str.startsWith('+')) {
    str = str.slice(1).trim();
  }

  // Strip currency symbols/codes and commas
  str = str.replace(/[₹$€£,\s]/g, '').replace(/^(INR|USD|EUR|GBP|Rs\.?)/i, '');
  if (!str) return null;

  const amountMinor = majorToMinor(str);
  return { amountMinor, isNegative };
}

export function normalizeText(str = '') {
  return String(str).trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildImportReference(userId, dateIso, amountMinor, type, description) {
  const payload = [
    String(userId),
    dateIso.slice(0, 10),
    String(amountMinor),
    type,
    normalizeText(description),
  ].join('|');

  const hash = crypto.createHash('sha256').update(payload).digest('hex').slice(0, 20);
  return `csv_${hash}`;
}

export async function previewCsvImport({
  buffer,
  user,
  columnMapping = null,
  currency = null,
  useAI = false,
  aiProvider = null,
}) {
  const csvText = validateCsvBuffer(buffer);
  const parsed = Papa.parse(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  });

  const headers = (parsed.meta?.fields || []).filter(Boolean);
  if (headers.length < 2) {
    throw new AppError('Could not detect valid CSV columns. Ensure the file is comma-separated.', 400);
  }

  const rawRows = parsed.data || [];
  if (rawRows.length === 0) {
    throw new AppError('CSV file contains no transaction rows.', 400);
  }
  if (rawRows.length > MAX_IMPORT_ROWS) {
    throw new AppError(`CSV exceeds the maximum limit of ${MAX_IMPORT_ROWS} rows per import.`, 400);
  }

  const detected = autoDetectMapping(headers);
  const mapping = columnMapping
    ? {
        date: columnMapping.date ?? detected.date,
        description: columnMapping.description ?? detected.description,
        debit: columnMapping.debit ?? detected.debit,
        credit: columnMapping.credit ?? detected.credit,
        amount: columnMapping.amount ?? detected.amount,
        type: columnMapping.type ?? detected.type,
        category: columnMapping.category ?? detected.category,
      }
    : detected;

  const targetCurrency = currency || user.preferredCurrency || 'INR';
  const userCats = getUserCategories(user);

  const validRows = [];
  const invalidRows = [];

  for (let i = 0; i < rawRows.length; i += 1) {
    const raw = rawRows[i];
    const rowNumber = i + 2; // 1-based + header row

    const rawDate = mapping.date ? raw[mapping.date] : '';
    const parsedDate = parseFlexibleDate(rawDate);
    if (!parsedDate) {
      invalidRows.push({
        rowNumber,
        reason: rawDate
          ? `Unsupported or invalid date format: "${rawDate}"`
          : 'Missing transaction date',
        raw,
      });
      continue;
    }

    const description = mapping.description ? String(raw[mapping.description] || '').trim() : '';
    if (!description) {
      invalidRows.push({
        rowNumber,
        reason: 'Empty transaction description',
        raw,
      });
      continue;
    }

    let amountMinor = null;
    let type = null;

    try {
      const debitVal = mapping.debit ? parseAmountCell(raw[mapping.debit]) : null;
      const creditVal = mapping.credit ? parseAmountCell(raw[mapping.credit]) : null;
      const singleVal = mapping.amount ? parseAmountCell(raw[mapping.amount]) : null;

      if (debitVal && debitVal.amountMinor > 0 && creditVal && creditVal.amountMinor > 0) {
        invalidRows.push({
          rowNumber,
          reason: 'Both Debit and Credit columns have non-zero values',
          raw,
        });
        continue;
      }

      if (debitVal && debitVal.amountMinor > 0) {
        amountMinor = debitVal.amountMinor;
        type = 'expense';
      } else if (creditVal && creditVal.amountMinor > 0) {
        amountMinor = creditVal.amountMinor;
        type = 'income';
      } else if (singleVal && singleVal.amountMinor > 0) {
        amountMinor = singleVal.amountMinor;
        const rawType = mapping.type ? String(raw[mapping.type] || '').trim().toLowerCase() : '';
        if (['credit', 'cr', 'income', 'deposit', 'inflow'].includes(rawType)) {
          type = 'income';
        } else if (['debit', 'dr', 'expense', 'withdrawal', 'outflow'].includes(rawType)) {
          type = 'expense';
        } else {
          type = singleVal.isNegative ? 'expense' : 'expense';
          if (!rawType && !singleVal.isNegative && /\b(salary|credit|refund|dividend|deposit)\b/i.test(description)) {
            type = 'income';
          }
        }
      } else {
        invalidRows.push({
          rowNumber,
          reason: 'Missing or zero transaction amount',
          raw,
        });
        continue;
      }
    } catch (err) {
      invalidRows.push({
        rowNumber,
        reason: `Invalid amount: ${err.message}`,
        raw,
      });
      continue;
    }

    const csvCategory = mapping.category ? String(raw[mapping.category] || '').trim() : '';
    const allowedCats = type === 'income' ? userCats.income : userCats.expense;
    const catResult = categoriseByRules({
      title: description,
      description,
      type,
      csvCategory,
      allowedCategories: allowedCats,
    });

    const dateIso = parsedDate.toISOString();
    const importReference = buildImportReference(
      user._id,
      dateIso,
      amountMinor,
      type,
      description
    );

    validRows.push({
      rowNumber,
      title: description.slice(0, 120),
      description: description.slice(0, 500),
      transactionDate: dateIso,
      amountMinor,
      currency: targetCurrency,
      type,
      category: catResult.category,
      categoryConfidence: catResult.confidence,
      categoryMethod: catResult.method,
      paymentMethod: 'Bank Transfer',
      importReference,
      isDuplicate: false,
      duplicateReason: null,
      selected: true,
    });
  }

  // Duplicate detection: check against existing MongoDB records + within the same CSV
  if (validRows.length > 0) {
    const refs = validRows.map((r) => r.importReference);
    const dates = validRows.map((r) => new Date(r.transactionDate));
    const minDate = new Date(Math.min(...dates.map((d) => d.getTime())) - 86400000);
    const maxDate = new Date(Math.max(...dates.map((d) => d.getTime())) + 86400000);

    const existingTxs = await Transaction.find({
      userId: user._id,
      $or: [
        { importReference: { $in: refs } },
        { transactionDate: { $gte: minDate, $lte: maxDate } },
      ],
    })
      .select('importReference transactionDate amountMinor type title description')
      .lean();

    const existingRefSet = new Set();
    for (const tx of existingTxs) {
      if (tx.importReference) existingRefSet.add(tx.importReference);
      const computedRef = buildImportReference(
        user._id,
        new Date(tx.transactionDate).toISOString(),
        tx.amountMinor,
        tx.type,
        tx.description || tx.title
      );
      existingRefSet.add(computedRef);
    }

    const seenInFile = new Set();
    for (const row of validRows) {
      if (existingRefSet.has(row.importReference)) {
        row.isDuplicate = true;
        row.duplicateReason = 'Matches an existing transaction in your account';
        row.selected = false;
      } else if (seenInFile.has(row.importReference)) {
        row.isDuplicate = true;
        row.duplicateReason = 'Duplicate row within this CSV file';
        row.selected = false;
      } else {
        seenInFile.add(row.importReference);
      }
    }
  }

  // Layer 2: Optional Gemini AI categorisation for ambiguous rows (explicit user opt-in only)
  let aiStatus = { requested: Boolean(useAI), usedAI: false, note: null };
  if (useAI) {
    const ambiguous = validRows
      .map((row, idx) => ({ idx, row }))
      .filter(({ row }) => row.categoryMethod === 'default')
      .map(({ idx, row }) => ({
        index: idx,
        type: row.type,
        description: row.description,
      }));

    if (ambiguous.length > 0) {
      const aiOutcome = await categoriseAmbiguousWithAI(
        ambiguous,
        {
          expenseCategories: userCats.expense,
          incomeCategories: userCats.income,
        },
        aiProvider
      );

      for (const [idx, suggestion] of aiOutcome.results.entries()) {
        validRows[idx].category = suggestion.category;
        validRows[idx].categoryConfidence = suggestion.confidence;
        validRows[idx].categoryMethod = suggestion.method;
      }

      aiStatus = {
        requested: true,
        usedAI: aiOutcome.usedAI,
        categorisedCount: aiOutcome.results.size,
        note: aiOutcome.fallbackReason,
      };
    } else {
      aiStatus = {
        requested: true,
        usedAI: false,
        categorisedCount: 0,
        note: 'All rows were already categorised by rules or CSV columns.',
      };
    }
  }

  const duplicateCount = validRows.filter((r) => r.isDuplicate).length;

  return {
    headers,
    mapping,
    rows: validRows,
    invalidRows,
    aiStatus,
    summary: {
      totalRows: rawRows.length,
      validCount: validRows.length,
      readyCount: validRows.length - duplicateCount,
      rejectedCount: invalidRows.length,
      duplicateCount,
    },
  };
}
