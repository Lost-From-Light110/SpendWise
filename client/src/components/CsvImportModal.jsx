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
  const [step, setStep] = useState('upload');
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
      className="m-auto w-full max-w-4xl rounded-3xl p-0"
    >
      <div
        className="flex items-center justify-between border-b px-6 py-4"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white shadow-md">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-aurora-primary">
              Import CSV Bank Statement
            </h2>
            <p className="text-xs text-aurora-muted">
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
          className="rounded-xl p-1.5 text-aurora-muted hover:bg-violet-500/10 hover:text-aurora-primary"
          aria-label="Close import modal"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="max-h-[75vh] overflow-y-auto p-6">
        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        {step === 'upload' ? (
          <div className="space-y-5">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-violet-400/40 bg-violet-500/5 px-6 py-10 text-center transition-colors hover:border-violet-500 hover:bg-violet-500/10"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-600 dark:text-violet-300">
                <Upload className="h-6 w-6" />
              </div>
              <p className="font-display mt-3 text-sm font-semibold text-aurora-primary">
                {file ? file.name : 'Click to choose a CSV bank statement'}
              </p>
              <p className="mt-1 text-xs text-aurora-muted">
                CSV files only, up to 5 MB. Processed in memory and never stored on disk.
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

            <label className="aurora-panel flex items-start gap-3 p-4">
              <input
                type="checkbox"
                checked={useAI}
                onChange={(e) => setUseAI(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-violet-400 text-violet-600 focus:ring-violet-500"
              />
              <span className="text-sm">
                <span className="flex items-center gap-1.5 font-semibold text-aurora-primary">
                  <Sparkles className="h-4 w-4 text-fuchsia-500" />
                  <span>Use Gemini AI for ambiguous descriptions (optional)</span>
                </span>
                <span className="mt-0.5 block text-xs text-aurora-muted">
                  Rule-based categorisation runs locally first. Enabling this sends only unmatched
                  descriptions to Gemini so you can review and edit suggestions before importing.
                </span>
              </span>
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="aurora-btn-secondary rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!file || loading}
                onClick={() => runPreview(null)}
                className="aurora-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{loading ? 'Parsing CSV...' : 'Parse & Preview'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Column Mapping */}
            <div className="aurora-panel p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold tracking-wider text-aurora-secondary uppercase">
                  Column Mapping
                </h3>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runPreview(mapping)}
                  className="aurora-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Re-apply Mapping</span>
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {MAPPING_FIELDS.map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-xs font-medium text-aurora-muted">{label}</label>
                    <select
                      value={mapping[key] || ''}
                      onChange={(e) => setMapping((prev) => ({ ...prev, [key]: e.target.value }))}
                      className="aurora-input mt-1 block w-full px-2.5 py-1.5 text-xs"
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

            {summary && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex items-center gap-2.5 rounded-xl border border-teal-400/35 bg-teal-500/10 px-3.5 py-2.5 text-xs text-teal-800 dark:text-teal-200">
                  <CheckCircle2 className="h-4 w-4 text-teal-500" />
                  <span>
                    <strong>{selectedRows.length}</strong> selected ({summary.validCount} valid)
                  </span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                  <span>
                    <strong>{summary.duplicateCount}</strong> potential duplicate(s)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInvalid((p) => !p)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2.5 text-left text-xs text-rose-800 dark:text-rose-200"
                >
                  <span className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-rose-500" />
                    <span>
                      <strong>{summary.rejectedCount}</strong> rejected row(s)
                    </span>
                  </span>
                  {summary.rejectedCount > 0 && (
                    <span className="underline">{showInvalid ? 'Hide' : 'Details'}</span>
                  )}
                </button>
              </div>
            )}

            {aiStatus?.requested && (
              <div className="aurora-panel px-3.5 py-2.5 text-xs text-aurora-secondary">
                <span className="font-semibold text-aurora-primary">AI Categorisation:</span>{' '}
                {aiStatus.usedAI
                  ? `Gemini suggested categories for ${aiStatus.categorisedCount} ambiguous row(s). Review before confirming.`
                  : aiStatus.note || 'Rule-based categorisation used.'}
              </div>
            )}

            {showInvalid && invalidRows.length > 0 && (
              <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3.5 text-xs text-rose-800 dark:text-rose-200">
                <p className="mb-2 font-semibold">Rejected Rows (will not be imported):</p>
                <ul className="max-h-36 space-y-1 overflow-y-auto">
                  {invalidRows.map((inv) => (
                    <li key={inv.rowNumber}>
                      <strong>Row {inv.rowNumber}:</strong> {inv.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div
              className="overflow-x-auto rounded-2xl border"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <table className="w-full text-left text-xs">
                <thead
                  className="border-b text-[11px] font-bold text-aurora-muted uppercase"
                  style={{
                    background: 'var(--bg-inset-soft)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <tr>
                    <th className="px-3 py-2.5">Import</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Description</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {rows.map((row, idx) => {
                    const catList =
                      row.type === 'income'
                        ? categories?.income || ['Salary', 'Other']
                        : categories?.expense || ['Other'];
                    return (
                      <tr
                        key={`${row.rowNumber}-${idx}`}
                        className={row.isDuplicate ? 'bg-amber-500/10' : ''}
                      >
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={() => toggleRow(idx)}
                            className="h-4 w-4 rounded border-violet-400 text-violet-600"
                          />
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-aurora-secondary">
                          {formatTransactionDate(row.transactionDate, timezone)}
                        </td>
                        <td className="max-w-xs px-3 py-2.5">
                          <p className="truncate font-semibold text-aurora-primary">{row.title}</p>
                          {row.isDuplicate && (
                            <p className="text-[11px] text-amber-600 dark:text-amber-300">
                              Duplicate: {row.duplicateReason}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={row.category}
                              onChange={(e) => updateRowCategory(idx, e.target.value)}
                              className="aurora-input px-2 py-1 text-xs"
                            >
                              {catList.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            {row.categoryMethod === 'ai' && (
                              <span className="rounded-full bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-bold text-fuchsia-600 dark:text-fuchsia-300">
                                AI {Math.round(row.categoryConfidence * 100)}%
                              </span>
                            )}
                            {row.categoryMethod === 'rule' && (
                              <span className="rounded-full bg-violet-500/12 px-2 py-0.5 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                                Rule
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className={`font-display tabular-nums px-3 py-2.5 text-right font-bold whitespace-nowrap ${
                            row.type === 'income'
                              ? 'text-teal-600 dark:text-teal-300'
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

            <div
              className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setStep('upload')}
                disabled={committing}
                className="aurora-btn-secondary rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Choose Different File
              </button>
              <button
                type="button"
                disabled={selectedRows.length === 0 || committing}
                onClick={handleConfirmImport}
                className="aurora-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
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
