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
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  const [confirmingKey, setConfirmingKey] = useState('');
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-aurora-primary">
            Recurring Expenses
          </h2>
          <p className="mt-0.5 text-sm text-aurora-muted">
            Track subscriptions, rent, utilities, and regular commitments ({currency}).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="aurora-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Add Recurring</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="aurora-card aurora-card-interactive stagger-1 p-5">
          <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
            Est. Monthly Total
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-aurora-primary">
            {formatMinorCurrency(summary.estimatedMonthlyMinor, currency)}
          </p>
        </div>
        <div className="aurora-card aurora-card-interactive stagger-2 p-5">
          <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
            Est. Yearly Total
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-violet-600 dark:text-violet-300">
            {formatMinorCurrency(summary.estimatedYearlyMinor, currency)}
          </p>
        </div>
        <div className="aurora-card aurora-card-interactive stagger-3 p-5">
          <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
            Active Commitments
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-teal-600 dark:text-teal-300">
            {summary.activeCount}
          </p>
        </div>
        <div className="aurora-card aurora-card-interactive stagger-4 p-5">
          <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
            Detected Patterns
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-amber-500">
            {visibleCandidates.length}
          </p>
        </div>
      </div>

      {visibleCandidates.length > 0 && (
        <section className="aurora-card border-violet-500/35 bg-gradient-to-r from-violet-500/10 via-fuchsia-500/8 to-cyan-500/10 p-5">
          <div className="mb-3.5 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <h3 className="font-display text-sm font-bold text-aurora-primary">
              Detected Recurring Patterns (Confirm to Track)
            </h3>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {visibleCandidates.map((cand) => (
              <div
                key={cand.candidateKey}
                className="aurora-panel flex flex-wrap items-center justify-between gap-3 p-3.5"
              >
                <div>
                  <p className="text-sm font-bold text-aurora-primary">{cand.title}</p>
                  <p className="text-xs text-aurora-muted">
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
                    className="aurora-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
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
                    className="aurora-btn-secondary rounded-xl px-2.5 py-1.5 text-xs font-semibold"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex items-center gap-2">
        {['all', 'active', 'inactive'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setStatusFilter(tab)}
            className={`rounded-xl px-4 py-1.5 text-xs font-bold capitalize transition-all ${
              statusFilter === tab
                ? 'aurora-btn-primary'
                : 'aurora-btn-secondary'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <section className="aurora-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-aurora-muted">
            <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
            <span>Loading recurring expenses...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="aurora-panel flex h-14 w-14 items-center justify-center rounded-2xl text-violet-500">
              <Repeat className="h-6 w-6" />
            </div>
            <h3 className="font-display mt-4 text-base font-bold text-aurora-primary">
              No recurring expenses found
            </h3>
            <p className="mt-1 max-w-sm text-sm text-aurora-muted">
              Add your subscriptions, rent, and regular bills to see your monthly commitment.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y md:hidden" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredItems.map((item) => (
                <div
                  key={item._id}
                  className={`space-y-2.5 p-4 ${!item.isActive ? 'opacity-65' : ''}`}
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-aurora-primary">
                          {item.title}
                        </p>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            item.isActive
                              ? 'bg-teal-500/14 text-teal-700 dark:text-teal-300'
                              : 'bg-violet-500/10 text-aurora-muted'
                          }`}
                        >
                          {item.isActive ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs capitalize text-aurora-muted">
                        {item.frequency} · Next {formatTransactionDate(item.nextExpectedDate, timezone)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display tabular-nums text-sm font-bold text-aurora-primary">
                        {formatMinorCurrency(item.amountMinor, currency)}
                      </p>
                      <p className="tabular-nums text-[11px] text-aurora-muted">
                        {formatMinorCurrency(item.estimatedMonthlyMinor, currency)}/mo
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-violet-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300">
                      {item.category}
                    </span>
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(item)}
                        className="rounded-lg p-1.5 text-aurora-muted hover:bg-violet-500/12 hover:text-violet-600"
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
                        className="rounded-lg p-1.5 text-aurora-muted hover:bg-violet-500/12 hover:text-violet-600"
                        aria-label={`Edit ${item.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="rounded-lg p-1.5 text-aurora-muted hover:bg-rose-500/12 hover:text-rose-500"
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead
                className="border-b text-xs font-bold tracking-wider text-aurora-muted uppercase"
                style={{
                  background: 'var(--bg-inset-soft)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <tr>
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Frequency</th>
                  <th className="px-5 py-3.5">Next Expected</th>
                  <th className="px-5 py-3.5 text-right">Amount</th>
                  <th className="px-5 py-3.5 text-right">Est. Monthly</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filteredItems.map((item) => (
                  <tr
                    key={item._id}
                    className={`transition-colors hover:bg-violet-500/6 ${
                      !item.isActive ? 'opacity-60' : ''
                    }`}
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <td className="px-5 py-3.5 font-semibold text-aurora-primary">{item.title}</td>
                    <td className="px-5 py-3.5">
                      <span className="rounded-full bg-violet-500/12 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
                        {item.category}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 capitalize text-aurora-secondary">
                      {item.frequency}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap text-aurora-secondary">
                      {formatTransactionDate(item.nextExpectedDate, timezone)}
                    </td>
                    <td className="font-display tabular-nums px-5 py-3.5 text-right font-bold whitespace-nowrap text-aurora-primary">
                      {formatMinorCurrency(item.amountMinor, currency)}
                    </td>
                    <td className="tabular-nums px-5 py-3.5 text-right whitespace-nowrap text-aurora-muted">
                      {formatMinorCurrency(item.estimatedMonthlyMinor, currency)}/mo
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          item.isActive
                            ? 'bg-teal-500/14 text-teal-700 dark:text-teal-300'
                            : 'bg-violet-500/10 text-aurora-muted'
                        }`}
                      >
                        {item.isActive ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          className="rounded-xl p-1.5 text-aurora-muted hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300"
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
                          className="rounded-xl p-1.5 text-aurora-muted hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300"
                          aria-label={`Edit ${item.title}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="rounded-xl p-1.5 text-aurora-muted hover:bg-rose-500/12 hover:text-rose-500"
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
          </>
        )}
      </section>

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
          className="m-auto w-full max-w-md rounded-3xl p-0"
        >
          <div
            className="flex items-center justify-between border-b px-6 py-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h3 className="font-display text-base font-bold text-aurora-primary">
              {editingItem ? 'Edit Recurring Expense' : 'Add Recurring Expense'}
            </h3>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl p-1 text-aurora-muted hover:bg-violet-500/10"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <form onSubmit={handleSave} className="space-y-4 p-6">
            {formError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                Name *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Netflix Subscription"
                className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                  Amount ({currency}) *
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={form.amount}
                  onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                  placeholder="649"
                  className="aurora-input tabular-nums mt-1.5 block w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                  Frequency *
                </label>
                <select
                  value={form.frequency}
                  onChange={(e) => setForm((p) => ({ ...p, frequency: e.target.value }))}
                  className="aurora-input mt-1.5 block w-full px-3 py-2 text-sm"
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
                <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                  Category *
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="aurora-input mt-1.5 block w-full px-3 py-2 text-sm"
                >
                  {expenseCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                  Next Expected Date *
                </label>
                <input
                  type="date"
                  required
                  value={form.nextExpectedDate}
                  onChange={(e) => setForm((p) => ({ ...p, nextExpectedDate: e.target.value }))}
                  className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-aurora-secondary">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-violet-400 text-violet-600"
              />
              <span>Active recurring commitment</span>
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="aurora-btn-secondary rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="aurora-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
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
