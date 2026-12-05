import { SUPPORTED_CURRENCIES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  resolvePeriodRange,
  getMonthlyReportData,
  getCategoriesReportData,
  getComparisonReportData,
  buildTransactionsCsv,
  buildSummaryCsv,
  buildFinancialReportPdfBuffer,
} from '../services/reportService.js';

function resolveCurrency(req) {
  const requested = req.query.currency;
  if (!requested) return req.user.preferredCurrency || 'INR';
  const upper = String(requested).trim().toUpperCase();
  if (!SUPPORTED_CURRENCIES.includes(upper)) {
    throw new AppError(`Unsupported currency: ${requested}`, 400);
  }
  return upper;
}

export async function getMonthlyReport(req, res, next) {
  try {
    const currency = resolveCurrency(req);
    const range = resolvePeriodRange(
      req.query.period || 'last_6_months',
      req.query.startDate,
      req.query.endDate
    );
    const data = await getMonthlyReportData(req.user._id, currency, range);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getCategoriesReport(req, res, next) {
  try {
    const currency = resolveCurrency(req);
    const range = resolvePeriodRange(
      req.query.period || 'current_month',
      req.query.startDate,
      req.query.endDate
    );
    const data = await getCategoriesReportData(req.user._id, currency, range);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getComparisonReport(req, res, next) {
  try {
    const currency = resolveCurrency(req);
    const range = resolvePeriodRange(
      req.query.period || 'current_month',
      req.query.startDate,
      req.query.endDate
    );
    const data = await getComparisonReportData(req.user._id, currency, range);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function exportReport(req, res, next) {
  try {
    const currency = resolveCurrency(req);
    const format = String(req.query.format || 'csv').toLowerCase();
    const type = String(req.query.type || 'transactions').toLowerCase();
    const range = resolvePeriodRange(
      req.query.period || 'last_6_months',
      req.query.startDate,
      req.query.endDate
    );

    const safeLabel = range.key.replace(/[^a-z0-9_-]/gi, '_');

    if (format === 'pdf') {
      const pdfBuffer = await buildFinancialReportPdfBuffer(req.user, currency, range);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="spendwise-report-${safeLabel}-${currency}.pdf"`
      );
      return res.status(200).send(pdfBuffer);
    }

    if (format === 'csv') {
      const csv =
        type === 'summary'
          ? await buildSummaryCsv(req.user._id, currency, range)
          : await buildTransactionsCsv(req.user._id, currency, range);

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="spendwise-${type}-${safeLabel}-${currency}.csv"`
      );
      return res.status(200).send(csv);
    }

    throw new AppError('Unsupported export format. Use "csv" or "pdf".', 400);
  } catch (error) {
    next(error);
  }
}
