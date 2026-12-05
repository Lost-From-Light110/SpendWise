import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Repeat,
  Sparkles,
  Check,
  Loader2,
  X,
  AlertCircle,
  PauseCircle,
  PlayCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getRecurringExpenses,
  createRecurringExpense,
  updateRecurringExpense,
  deleteRecurringExpense,
} from '../services/recurringService';
import { getCategories } from '../services/transactionService';
import { formatMinorCurrency, formatTransactionDate, toDateInputValue } from '../utils/currency';
import ConfirmDialog from '../components/ConfirmDialog';

const FREQUENCIES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];

export default function RecurringExpensesPage() {
  const { user } = useAuth();
  const currency = user?.preferredCurrency || 'INR';
  const timezone = user?.timezone || 'Asia/Kolkata';

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    activeCount: 0,
    inactiveCount: 0,
    estimatedMonthlyMinor: 0,
    estimatedYearlyMinor: 0,
  });
  const [candidates, setCandidates] = useState([]);
  const [dismissedKeys, setDismissedKeys] = useState(new Set());
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'inactive'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal state
  const dialogRef = useRef(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({
    title: '',
    amount: '',
    category: 'Subscriptions',
    frequency: 'monthly',
    nextExpectedDate: toDateInputValue(),
    isActive: true,
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Confirming candidate
  const [confirmingKey, setConfirmingKey] = useState('');

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [recRes, catRes] = await Promise.all([
        getRecurringExpenses(currency),
        getCategories(),
      ]);
      setItems(recRes.data?.recurring || []);
      setSummary(
        recRes.data?.summary || {
          activeCount: 0,
          inactiveCount: 0,
          estimatedMonthlyMinor: 0,
          estimatedYearlyMinor: 0,
        }
      );
      setCandidates(recRes.data?.detectedCandidates || []);
      setExpenseCategories(catRes.data?.expense || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load recurring expenses.');
    } finally {
      setLoading(false);
    }
  }, [currency]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (modalOpen && !d.open) d.showModal();
    if (!modalOpen && d.open) d.close();
  }, [modalOpen]);

  function openCreateModal() {
    setEditingItem(null);
    setFormError('');
    setForm({
      title: '',
      amount: '',
      category: expenseCategories.includes('Subscriptions')
        ? 'Subscriptions'
        : expenseCategories[0] || 'Other',
      frequency: 'monthly',
      nextExpectedDate: toDateInputValue(),
      isActive: true,
    });
    setModalOpen(true);
  }

  function openEditModal(item) {
    setEditingItem(item);
    setFormError('');
    setForm({
      title: item.title,
      amount: (item.amountMinor / 100).toFixed(2),
      category: item.category,
      frequency: item.frequency,
      nextExpectedDate: toDateInputValue(item.nextExpectedDate),
      isActive: Boolean(item.isActive),
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim()) {
      setFormError('Subscription or bill name is required.');
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(form.amount.trim()) || Number(form.amount) <= 0) {
      setFormError('Enter a valid amount greater than zero.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        amount: form.amount.trim(),
        currency,
        category: form.category,
        frequency: form.frequency,
        nextExpectedDate: form.nextExpectedDate,
        isActive: form.isActive,
      };
      if (editingItem?._id) {
        await updateRecurringExpense(editingItem._id, payload);
      } else {
        await createRecurringExpense(payload);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save recurring expense.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(item) {
    try {
      await updateRecurringExpense(item._id, { isActive: !item.isActive });
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status.');
    }
  }

  async function handleConfirmCandidate(candidate) {
    setConfirmingKey(candidate.candidateKey);
    setError('');
    try {
      await createRecurringExpense({
        title: candidate.title,
        amountMinor: candidate.amountMinor,
        currency: candidate.currency,
        category: candidate.category,
        frequency: candidate.frequency,
        nextExpectedDate: candidate.nextExpectedDate,
        isActive: true,
      });
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to confirm detected pattern.');
    } finally {
      setConfirmingKey('');
    }
  }

  async function handleDelete() {
    if (!deleteTarget?._id) return;
    setDeleting(true);
    try {
      await deleteRecurringExpense(deleteTarget._id);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete recurring expense.');
    } finally {
      setDeleting(false);
    }
  }

  const visibleCandidates = candidates.filter((c) => !dismissedKeys.has(c.candidateKey));
  const filteredItems = items.filter((item) => {
    if (statusFilter === 'active') return item.isActive;
    if (statusFilter === 'inactive') return !item.isActive;
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Recurring Expenses
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Track subscriptions, rent, utilities, and regular commitments ({currency}).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950"
        >
          <Plus className="h-4 w-4" />
          <span>Add Recurring Expense</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Estimated Monthly Total
          </p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-white">
            {formatMinorCurrency(summary.estimatedMonthlyMinor, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Estimated Yearly Total
          </p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-white">
            {formatMinorCurrency(summary.estimatedYearlyMinor, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Commitments
          </p>
          <p className="mt-1.5 text-xl font-semibold text-emerald-600 dark:text-emerald-400">
            {summary.activeCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Detected Patterns
          </p>
          <p className="mt-1.5 text-xl font-semibold text-amber-600 dark:text-amber-400">
            {visibleCandidates.length}
          </p>
        </div>
      </div>

      {/* Detected Recurring Pattern Candidates */}
      {visibleCandidates.length > 0 && (
        <section className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Detected Recurring Patterns (Confirm to Track)
            </h3>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {visibleCandidates.map((cand) => (
              <div
                key={cand.candidateKey}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {cand.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatMinorCurrency(cand.amountMinor, currency)} ·{' '}
                    <span className="capitalize">{cand.frequency}</span> · seen{' '}
                    {cand.occurrenceCount}x · Next:{' '}
                    {formatTransactionDate(cand.nextExpectedDate, timezone)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={confirmingKey === cand.candidateKey}
                    onClick={() => handleConfirmCandidate(cand)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {confirmingKey === cand.candidateKey ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    <span>Confirm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDismissedKeys((prev) => new Set([...prev, cand.candidateKey]))
                    }
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {['all', 'active', 'inactive'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
              statusFilter === tab
                ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Recurring Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
            <span>Loading recurring expenses...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
              <Repeat className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
              No recurring expenses found
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              Add your subscriptions, rent, and regular bills to see your monthly commitment.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Frequency</th>
                  <th className="px-4 py-3">Next Expected</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Est. Monthly</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredItems.map((item) => (
                  <tr
                    key={item._id}
                    className={`transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                      !item.isActive ? 'opacity-65' : ''
                    }`}
                  >
                    <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-white">
                      {item.title}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {item.category}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 capitalize text-slate-600 dark:text-slate-300">
                      {item.frequency}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {formatTransactionDate(item.nextExpectedDate, timezone)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold whitespace-nowrap text-slate-900 dark:text-white">
                      {formatMinorCurrency(item.amountMinor, currency)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap text-slate-600 dark:text-slate-400">
                      {formatMinorCurrency(item.estimatedMonthlyMinor, currency)}/mo
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                          item.isActive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {item.isActive ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                          title={item.isActive ? 'Pause' : 'Resume'}
                          aria-label={item.isActive ? `Pause ${item.title}` : `Resume ${item.title}`}
                        >
                          {item.isActive ? (
                            <PauseCircle className="h-4 w-4" />
                          ) : (
                            <PlayCircle className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                          aria-label={`Edit ${item.title}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/60"
                          aria-label={`Delete ${item.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <dialog
          ref={dialogRef}
          onCancel={(e) => {
            e.preventDefault();
            if (!saving) setModalOpen(false);
          }}
          onClick={(e) => {
            if (e.target === dialogRef.current && !saving) setModalOpen(false);
          }}
          className="m-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {editingItem ? 'Edit Recurring Expense' : 'Add Recurring Expense'}
            </h3>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <form onSubmit={handleSave} className="space-y-4 p-6">
            {formError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Name *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Netflix Subscription"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Amount ({currency}) *
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={form.amount}
                  onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                  placeholder="649"
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Frequency *
                </label>
                <select
                  value={form.frequency}
                  onChange={(e) => setForm((p) => ({ ...p, frequency: e.target.value }))}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {FREQUENCIES.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Category *
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {expenseCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Next Expected Date *
                </label>
                <input
                  type="date"
                  required
                  value={form.nextExpectedDate}
                  onChange={(e) => setForm((p) => ({ ...p, nextExpectedDate: e.target.value }))}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600"
              />
              <span>Active recurring commitment</span>
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingItem ? 'Save Changes' : 'Add Expense'}</span>
              </button>
            </div>
          </form>
        </dialog>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete recurring expense?"
        message={`Remove "${deleteTarget?.title || ''}" from your recurring expenses list?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
