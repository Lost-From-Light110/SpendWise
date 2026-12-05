import Transaction from '../models/Transaction.js';
import { AppError } from '../utils/AppError.js';
import { SUPPORTED_CURRENCIES } from '../models/User.js';
import { buildImportReference, previewCsvImport } from '../services/csvImportService.js';
import { confirmImportSchema } from '../validators/importValidator.js';

export async function previewImport(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      throw new AppError('Please upload a CSV file.', 400);
    }

    let columnMapping = null;
    if (req.body.columnMapping) {
      try {
        columnMapping =
          typeof req.body.columnMapping === 'string'
            ? JSON.parse(req.body.columnMapping)
            : req.body.columnMapping;
      } catch {
        throw new AppError('Invalid columnMapping JSON.', 400);
      }
    }

    let currency = req.user.preferredCurrency || 'INR';
    if (req.body.currency) {
      const upper = String(req.body.currency).trim().toUpperCase();
      if (!SUPPORTED_CURRENCIES.includes(upper)) {
        throw new AppError(`Unsupported currency: ${req.body.currency}`, 400);
      }
      currency = upper;
    }

    const useAI = req.body.useAI === true || req.body.useAI === 'true';

    const preview = await previewCsvImport({
      buffer: req.file.buffer,
      user: req.user,
      columnMapping,
      currency,
      useAI,
    });

    res.status(200).json({
      success: true,
      data: preview,
    });
  } catch (error) {
    next(error);
  }
}

export async function confirmImport(req, res, next) {
  try {
    const parsed = confirmImportSchema.parse(req.body);
    const defaultCurrency = req.user.preferredCurrency || 'INR';

    const prepared = parsed.transactions.map((row) => {
      const importReference =
        row.importReference ||
        buildImportReference(
          req.user._id,
          row.transactionDate.toISOString(),
          row.amountMinor,
          row.type,
          row.description || row.title
        );

      return {
        userId: req.user._id,
        title: row.title,
        description: row.description,
        amountMinor: row.amountMinor,
        currency: row.currency || defaultCurrency,
        type: row.type,
        category: row.category,
        transactionDate: row.transactionDate,
        paymentMethod: row.paymentMethod,
        notes: row.notes,
        source: 'csv_import',
        importReference,
      };
    });

    let toInsert = prepared;
    let skippedDuplicates = 0;

    if (parsed.skipDuplicates) {
      const refs = prepared.map((r) => r.importReference);
      const existing = await Transaction.find({
        userId: req.user._id,
        importReference: { $in: refs },
      })
        .select('importReference')
        .lean();

      const existingSet = new Set(existing.map((e) => e.importReference));
      const seenBatch = new Set();
      toInsert = [];

      for (const item of prepared) {
        if (existingSet.has(item.importReference) || seenBatch.has(item.importReference)) {
          skippedDuplicates += 1;
        } else {
          seenBatch.add(item.importReference);
          toInsert.push(item);
        }
      }
    }

    let inserted = [];
    if (toInsert.length > 0) {
      inserted = await Transaction.insertMany(toInsert, { ordered: true });
    }

    res.status(201).json({
      success: true,
      message: `Imported ${inserted.length} transaction${inserted.length === 1 ? '' : 's'}${
        skippedDuplicates > 0 ? ` (${skippedDuplicates} duplicate(s) skipped)` : ''
      }.`,
      data: {
        importedCount: inserted.length,
        skippedDuplicates,
      },
    });
  } catch (error) {
    next(error);
  }
}
