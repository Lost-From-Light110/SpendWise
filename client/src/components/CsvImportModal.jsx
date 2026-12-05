import { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { previewCsvFile, confirmCsvImport } from '../services/importService';
import { formatMinorCurrency, formatTransactionDate } from '../utils/currency';

const MAPPING_FIELDS = [
  { key: 'date', label: 'Date *' },
  { key: 'description', label: 'Description *' },
  { key: 'debit', label: 'Debit (Expense)' },
  { key: 'credit', label: 'Credit (Income)' },
  { key: 'amount', label: 'Amount (Single Col)' },
  { key: 'type', label: 'Type (Dr/Cr)' },
  { key: 'category', label: 'Category' },
];

export default function CsvImportModal({
  open,
  categories,
  currency = 'INR',
  timezone = 'Asia/Kolkata',
  onImported,
  onClose,
}) {
  const dialogRef = useRef(null);
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [useAI, setUseAI] = useState(false);
  const [step, setStep] = useState('upload'); // 'upload' | 'review'
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState('');

  const [headers, setHeaders] = useState([]);
  const [mapping, setMapping] = useState({});
  const [rows, setRows] = useState([]);
  const [invalidRows, setInvalidRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);
  const [showInvalid, setShowInvalid] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function resetState() {
    setFile(null);
    setUseAI(false);
    setStep('upload');
    setLoading(false);
    setCommitting(false);
    setError('');
    setHeaders([]);
    setMapping({});
    setRows([]);
    setInvalidRows([]);
    setSummary(null);
    setAiStatus(null);
    setShowInvalid(false);
  }

  function handleClose() {
    if (loading || committing) return;
    resetState();
    onClose();
  }

  if (!open) return null;

  async function runPreview(overrideMapping = null) {
    if (!file) {
      setError('Please select a CSV file first.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await previewCsvFile(file, {
        columnMapping: overrideMapping,
        currency,
        useAI,
      });
      const data = res.data;
      setHeaders(data.headers || []);
      setMapping(data.mapping || {});
      setRows(data.rows || []);
      setInvalidRows(data.invalidRows || []);
      setSummary(data.summary || null);
      setAiStatus(data.aiStatus || null);
      setStep('review');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to parse CSV file.');
    } finally {
      setLoading(false);
    }
  }

  function toggleRow(index) {
    setRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, selected: !r.selected } : r))
    );
  }

  function updateRowCategory(index, nextCategory) {
    setRows((prev) =>
      prev.map((r, i) =>
        i === index ? { ...r, category: nextCategory, categoryMethod: 'manual' } : r
      )
    );
  }

  const selectedRows = rows.filter((r) => r.selected);

  async function handleConfirmImport() {
    if (selectedRows.length === 0) {
      setError('Select at least one transaction to import.');
      return;
    }

    setCommitting(true);
    setError('');
    try {
      const payload = selectedRows.map((r) => ({
        title: r.title,
        description: r.description,
        amountMinor: r.amountMinor,
        currency: r.currency,
        type: r.type,
        category: r.category,
        transactionDate: r.transactionDate,
        paymentMethod: r.paymentMethod,
        importReference: r.importReference,
      }));

      const res = await confirmCsvImport(payload, true);
      if (onImported) {
        await onImported(res.message);
      }
      resetState();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to commit imported transactions.');
    } finally {
      setCommitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) handleClose();
      }}
      className="m-auto w-full max-w-4xl rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <FileSpreadsheet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Import CSV Bank Statement
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {step === 'upload'
                ? 'Step 1 of 2 — Upload CSV and choose categorisation options'
                : 'Step 2 of 2 — Map columns, review duplicates & categories, and confirm'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          disabled={loading || committing}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          aria-label="Close import modal"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="max-h-[75vh] overflow-y-auto p-6">
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 'upload' ? (
          <div className="space-y-5">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center transition-colors hover:border-emerald-500 hover:bg-emerald-50/30 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-emerald-500"
            >
              <Upload className="h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
                {file ? file.name : 'Click to choose a CSV bank statement'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                CSV files only, up to 5 MB. Raw files are processed in memory and never stored.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0] || null;
                  setFile(picked);
                  setError('');
                }}
              />
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <input
                type="checkbox"
                checked={useAI}
                onChange={(e) => setUseAI(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-sm">
                <span className="flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
                  <Sparkles className="h-4 w-4 text-emerald-500" />
                  <span>Use Gemini AI for ambiguous descriptions (optional)</span>
                </span>
                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                  Rule-based categorisation runs locally first. Enabling this sends only unmatched
                  descriptions to Gemini so you can review and edit suggestions before importing.
                </span>
              </span>
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!file || loading}
                onClick={() => runPreview(null)}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{loading ? 'Parsing CSV...' : 'Parse & Preview'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Column Mapping Controls */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold tracking-wider text-slate-600 uppercase dark:text-slate-300">
                  Column Mapping
                </h3>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runPreview(mapping)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Re-apply Mapping</span>
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {MAPPING_FIELDS.map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                      {label}
                    </label>
                    <select
                      value={mapping[key] || ''}
                      onChange={(e) =>
                        setMapping((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="">— None —</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {/* Summary Badges */}
            {summary && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs dark:border-emerald-900/50 dark:bg-emerald-950/30">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    <strong className="font-semibold">{selectedRows.length}</strong> selected to
                    import ({summary.validCount} valid)
                  </span>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs dark:border-amber-900/50 dark:bg-amber-950/30">
                  <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>
                    <strong className="font-semibold">{summary.duplicateCount}</strong> potential
                    duplicate(s)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInvalid((p) => !p)}
                  className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3.5 py-2.5 text-left text-xs dark:border-rose-900/50 dark:bg-rose-950/30"
                >
                  <span className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    <span>
                      <strong className="font-semibold">{summary.rejectedCount}</strong> rejected
                      row(s)
                    </span>
                  </span>
                  {summary.rejectedCount > 0 && (
                    <span className="underline">{showInvalid ? 'Hide' : 'Details'}</span>
                  )}
                </button>
              </div>
            )}

            {aiStatus?.requested && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <span className="font-semibold">AI Categorisation:</span>{' '}
                {aiStatus.usedAI
                  ? `Gemini suggested categories for ${aiStatus.categorisedCount} ambiguous row(s). Review before confirming.`
                  : aiStatus.note || 'Rule-based categorisation used.'}
              </div>
            )}

            {/* Rejected Rows Drawer */}
            {showInvalid && invalidRows.length > 0 && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 text-xs dark:border-rose-900/50 dark:bg-rose-950/20">
                <p className="mb-2 font-semibold text-rose-700 dark:text-rose-300">
                  Rejected Rows (will not be imported):
                </p>
                <ul className="max-h-36 space-y-1 overflow-y-auto text-rose-700 dark:text-rose-300">
                  {invalidRows.map((inv) => (
                    <li key={inv.rowNumber}>
                      <strong>Row {inv.rowNumber}:</strong> {inv.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Preview Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">Import</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Description</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((row, idx) => {
                    const catList =
                      row.type === 'income'
                        ? categories?.income || ['Salary', 'Other']
                        : categories?.expense || ['Other'];
                    return (
                      <tr
                        key={`${row.rowNumber}-${idx}`}
                        className={row.isDuplicate ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''}
                      >
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={() => toggleRow(idx)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                          />
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {formatTransactionDate(row.transactionDate, timezone)}
                        </td>
                        <td className="max-w-xs px-3 py-2.5">
                          <p className="truncate font-medium text-slate-900 dark:text-white">
                            {row.title}
                          </p>
                          {row.isDuplicate && (
                            <p className="text-[11px] text-amber-600 dark:text-amber-400">
                              Duplicate: {row.duplicateReason}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={row.category}
                              onChange={(e) => updateRowCategory(idx, e.target.value)}
                              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                            >
                              {catList.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            {row.categoryMethod === 'ai' && (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                                AI {Math.round(row.categoryConfidence * 100)}%
                              </span>
                            )}
                            {row.categoryMethod === 'rule' && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                Rule
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-semibold whitespace-nowrap ${
                            row.type === 'income'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {row.type === 'income' ? '+' : '-'}
                          {formatMinorCurrency(row.amountMinor, row.currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setStep('upload')}
                disabled={committing}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Choose Different File
              </button>
              <button
                type="button"
                disabled={selectedRows.length === 0 || committing}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950"
              >
                {committing && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {committing
                    ? 'Importing...'
                    : `Confirm & Import (${selectedRows.length})`}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
