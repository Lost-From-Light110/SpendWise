import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  PieChart,
  Loader2,
  X,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getBudgets,
  createBudget,
  updateBudget,
  deleteBudget,
} from '../services/budgetGoalService';
import { getCategories } from '../services/transactionService';
import { formatMinorCurrency } from '../utils/currency';
import ConfirmDialog from '../components/ConfirmDialog';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const STATUS_META = {
  normal: {
    label: 'On Track',
    bar: 'from-indigo-500 via-violet-500 to-cyan-400',
    badge: 'bg-teal-500/14 text-teal-700 dark:text-teal-300',
  },
  approaching: {
    label: 'Approaching Limit',
    bar: 'from-amber-400 to-orange-500',
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  near_limit: {
    label: 'Near Limit',
    bar: 'from-orange-500 to-rose-500',
    badge: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  },
  exceeded: {
    label: 'Budget Exceeded',
    bar: 'from-rose-500 to-pink-600',
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
};

export default function BudgetsPage() {
  const { user, updateProfile } = useAuth();
  const currency = user?.preferredCurrency || 'INR';

  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const [budgets, setBudgets] = useState([]);
  const [summary, setSummary] = useState({
    budgetCount: 0,
    totalAllocatedMinor: 0,
    totalSpentMinor: 0,
    totalRemainingMinor: 0,
    overallPercentage: 0,
  });
  const [alerts, setAlerts] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const dialogRef = useRef(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [formCategory, setFormCategory] = useState('Food & Dining');
  const [formLimit, setFormLimit] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [showThresholds, setShowThresholds] = useState(false);
  const [approachingPct, setApproachingPct] = useState(user?.budgetThresholds?.approaching ?? 70);
  const [nearLimitPct, setNearLimitPct] = useState(user?.budgetThresholds?.nearLimit ?? 90);
  const [savingThresholds, setSavingThresholds] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [budgetRes, catRes] = await Promise.all([
        getBudgets({ month, year, currency }),
        getCategories(),
      ]);
      setBudgets(budgetRes.data?.budgets || []);
      setSummary(
        budgetRes.data?.summary || {
          budgetCount: 0,
          totalAllocatedMinor: 0,
          totalSpentMinor: 0,
          totalRemainingMinor: 0,
          overallPercentage: 0,
        }
      );
      setAlerts(budgetRes.data?.alerts || []);
      setExpenseCategories(catRes.data?.expense || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load budgets.');
    } finally {
      setLoading(false);
    }
  }, [month, year, currency]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) dialog.showModal();
    if (!modalOpen && dialog.open) dialog.close();
  }, [modalOpen]);

  function openCreateModal() {
    setEditingBudget(null);
    setFormError('');
    const usedCats = new Set(budgets.map((b) => b.category));
    const firstUnused =
      expenseCategories.find((c) => !usedCats.has(c)) || expenseCategories[0] || 'Food & Dining';
    setFormCategory(firstUnused);
    setFormLimit('');
    setModalOpen(true);
  }

  function openEditModal(budget) {
    setEditingBudget(budget);
    setFormError('');
    setFormCategory(budget.category);
    setFormLimit((budget.monthlyLimitMinor / 100).toFixed(2));
    setModalOpen(true);
  }

  async function handleSaveBudget(e) {
    e.preventDefault();
    setFormError('');
    if (!/^\d+(\.\d{1,2})?$/.test(formLimit.trim()) || Number(formLimit) <= 0) {
      setFormError('Enter a valid monthly limit greater than zero.');
      return;
    }

    setSaving(true);
    try {
      if (editingBudget?._id) {
        await updateBudget(editingBudget._id, {
          category: formCategory,
          monthlyLimit: formLimit.trim(),
        });
      } else {
        await createBudget({
          category: formCategory,
          monthlyLimit: formLimit.trim(),
          currency,
          month,
          year,
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save budget.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveThresholds(e) {
    e.preventDefault();
    if (Number(approachingPct) >= Number(nearLimitPct)) {
      setError('Approaching threshold must be lower than near-limit threshold.');
      return;
    }
    setSavingThresholds(true);
    setError('');
    try {
      await updateProfile({
        budgetThresholds: {
          approaching: Number(approachingPct),
          nearLimit: Number(nearLimitPct),
        },
      });
      setShowThresholds(false);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save warning thresholds.');
    } finally {
      setSavingThresholds(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget?._id) return;
    setDeleting(true);
    try {
      await deleteBudget(deleteTarget._id);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete budget.');
    } finally {
      setDeleting(false);
    }
  }

  const yearOptions = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-aurora-primary">
            Monthly Budgets
          </h2>
          <p className="mt-0.5 text-sm text-aurora-muted">
            Track category spending limits for {MONTHS[month - 1]} {year} ({currency}).
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
          <select
            aria-label="Select month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="aurora-input w-full px-3 py-2 text-xs font-medium sm:w-auto sm:text-sm"
          >
            {MONTHS.map((label, idx) => (
              <option key={label} value={idx + 1}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Select year"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="aurora-input w-full px-3 py-2 text-xs font-medium sm:w-auto sm:text-sm"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowThresholds((p) => !p)}
            className="aurora-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold sm:w-auto sm:px-3.5 sm:text-sm"
          >
            <SlidersHorizontal className="h-4 w-4 text-violet-500" />
            <span>Thresholds</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="aurora-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold sm:w-auto sm:px-4 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Create Budget</span>
          </button>
        </div>
      </div>

      {showThresholds && (
        <form onSubmit={handleSaveThresholds} className="aurora-card flex flex-wrap items-end gap-4 p-4">
          <div>
            <label className="block text-xs font-semibold text-aurora-secondary">
              Approaching Limit (%)
            </label>
            <input
              type="number"
              min={10}
              max={95}
              value={approachingPct}
              onChange={(e) => setApproachingPct(e.target.value)}
              className="aurora-input mt-1 w-28 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-aurora-secondary">
              Near Limit (%)
            </label>
            <input
              type="number"
              min={50}
              max={99}
              value={nearLimitPct}
              onChange={(e) => setNearLimitPct(e.target.value)}
              className="aurora-input mt-1 w-28 px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={savingThresholds}
            className="aurora-btn-primary rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
          >
            {savingThresholds ? 'Saving...' : 'Save Thresholds'}
          </button>
        </form>
      )}

      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((alert) => (
            <div
              key={alert.budgetId}
              className={`flex items-center gap-2.5 rounded-2xl border-l-4 px-4 py-3 text-sm font-medium ${
                alert.status === 'exceeded'
                  ? 'border-l-rose-500 bg-rose-500/12 text-rose-800 dark:text-rose-200'
                  : 'border-l-amber-500 bg-amber-500/12 text-amber-800 dark:text-amber-200'
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{alert.message}</span>
            </div>
          ))}
        </div>
      )}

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
            Total Allocated
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-aurora-primary">
            {formatMinorCurrency(summary.totalAllocatedMinor, currency)}
          </p>
        </div>
        <div className="aurora-card aurora-card-interactive stagger-2 p-5">
          <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
            Total Spent
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {formatMinorCurrency(summary.totalSpentMinor, currency)}
          </p>
        </div>
        <div className="aurora-card aurora-card-interactive stagger-3 p-5">
          <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
            Remaining
          </p>
          <p
            className={`font-display tabular-nums mt-2 text-2xl font-bold ${
              summary.totalRemainingMinor >= 0
                ? 'text-teal-600 dark:text-teal-300'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatMinorCurrency(summary.totalRemainingMinor, currency)}
          </p>
        </div>
        <div className="aurora-card aurora-card-interactive stagger-4 p-5">
          <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
            Overall Used
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-violet-600 dark:text-violet-300">
            {summary.overallPercentage}%
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-aurora-muted">
          <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
          <span>Loading budgets...</span>
        </div>
      ) : budgets.length === 0 ? (
        <div className="aurora-card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="aurora-panel flex h-14 w-14 items-center justify-center rounded-2xl text-violet-500">
            <PieChart className="h-6 w-6" />
          </div>
          <h3 className="font-display mt-4 text-base font-bold text-aurora-primary">
            No budgets for {MONTHS[month - 1]} {year}
          </h3>
          <p className="mt-1 max-w-sm text-sm text-aurora-muted">
            Create monthly spending limits per category to stay ahead of overspending.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="aurora-btn-primary mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>Create your first budget</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {budgets.map((b) => {
            const meta = STATUS_META[b.status] || STATUS_META.normal;
            return (
              <div key={b._id} className="aurora-card aurora-card-interactive p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-aurora-primary">
                      {b.category}
                    </h3>
                    <span
                      className={`mt-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badge}`}
                    >
                      {meta.label} · {b.percentage}%
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(b)}
                      className="rounded-xl p-1.5 text-aurora-muted hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300"
                      aria-label={`Edit ${b.category} budget`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(b)}
                      className="rounded-xl p-1.5 text-aurora-muted hover:bg-rose-500/12 hover:text-rose-500"
                      aria-label={`Delete ${b.category} budget`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 h-3 overflow-hidden rounded-full bg-violet-500/12">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${meta.bar}`}
                    style={{ width: `${Math.min(100, b.percentage)}%` }}
                  />
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-aurora-muted">
                  <span>
                    Spent:{' '}
                    <strong className="tabular-nums text-aurora-primary">
                      {formatMinorCurrency(b.spentMinor, currency)}
                    </strong>
                  </span>
                  <span>
                    Limit:{' '}
                    <strong className="tabular-nums text-aurora-primary">
                      {formatMinorCurrency(b.monthlyLimitMinor, currency)}
                    </strong>
                  </span>
                  <span
                    className={`tabular-nums font-semibold ${
                      b.remainingMinor >= 0
                        ? 'text-teal-600 dark:text-teal-300'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {b.remainingMinor >= 0
                      ? `${formatMinorCurrency(b.remainingMinor, currency)} left`
                      : `Over by ${formatMinorCurrency(Math.abs(b.remainingMinor), currency)}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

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
              {editingBudget ? 'Edit Monthly Budget' : 'Create Monthly Budget'}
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
          <form onSubmit={handleSaveBudget} className="space-y-4 p-6">
            {formError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                Expense Category
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                disabled={Boolean(editingBudget)}
                className="aurora-input mt-1.5 block w-full px-3 py-2 text-sm disabled:opacity-60"
              >
                {expenseCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                Monthly Limit ({currency})
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={formLimit}
                onChange={(e) => setFormLimit(e.target.value)}
                placeholder="e.g. 5000"
                className="aurora-input tabular-nums mt-1.5 block w-full px-3.5 py-2 text-sm"
              />
            </div>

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
                <span>{editingBudget ? 'Save Changes' : 'Create Budget'}</span>
              </button>
            </div>
          </form>
        </dialog>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete budget?"
        message={`Remove the ${MONTHS[month - 1]} ${year} budget for "${deleteTarget?.category || ''}"? Your transactions will not be affected.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
