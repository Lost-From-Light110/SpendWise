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
    bar: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  approaching: {
    label: 'Approaching Limit',
    bar: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  },
  near_limit: {
    label: 'Near Limit',
    bar: 'bg-orange-500',
    badge: 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
  },
  exceeded: {
    label: 'Budget Exceeded',
    bar: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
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

  // Budget Modal
  const dialogRef = useRef(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [formCategory, setFormCategory] = useState('Food & Dining');
  const [formLimit, setFormLimit] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Threshold settings
  const [showThresholds, setShowThresholds] = useState(false);
  const [approachingPct, setApproachingPct] = useState(user?.budgetThresholds?.approaching ?? 70);
  const [nearLimitPct, setNearLimitPct] = useState(user?.budgetThresholds?.nearLimit ?? 90);
  const [savingThresholds, setSavingThresholds] = useState(false);

  // Delete confirmation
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
    const firstUnused = expenseCategories.find((c) => !usedCats.has(c)) || expenseCategories[0] || 'Food & Dining';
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
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Monthly Budgets
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Track category spending limits for {MONTHS[month - 1]} {year} ({currency}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Thresholds</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950"
          >
            <Plus className="h-4 w-4" />
            <span>Create Budget</span>
          </button>
        </div>
      </div>

      {/* Configurable Warning Thresholds */}
      {showThresholds && (
        <form
          onSubmit={handleSaveThresholds}
          className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Approaching Limit (%)
            </label>
            <input
              type="number"
              min={10}
              max={95}
              value={approachingPct}
              onChange={(e) => setApproachingPct(e.target.value)}
              className="mt-1 w-28 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Near Limit (%)
            </label>
            <input
              type="number"
              min={50}
              max={99}
              value={nearLimitPct}
              onChange={(e) => setNearLimitPct(e.target.value)}
              className="mt-1 w-28 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={savingThresholds}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {savingThresholds ? 'Saving...' : 'Save Thresholds'}
          </button>
        </form>
      )}

      {/* In-app Budget Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((alert) => (
            <div
              key={alert.budgetId}
              className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
                alert.status === 'exceeded'
                  ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200'
                  : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200'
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
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Allocated</p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-white">
            {formatMinorCurrency(summary.totalAllocatedMinor, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Spent</p>
          <p className="mt-1.5 text-xl font-semibold text-rose-600 dark:text-rose-400">
            {formatMinorCurrency(summary.totalSpentMinor, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Remaining</p>
          <p
            className={`mt-1.5 text-xl font-semibold ${
              summary.totalRemainingMinor >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatMinorCurrency(summary.totalRemainingMinor, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overall Used</p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-white">
            {summary.overallPercentage}%
          </p>
        </div>
      </div>

      {/* Budget Cards Grid */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          <span>Loading budgets...</span>
        </div>
      ) : budgets.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
            <PieChart className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
            No budgets for {MONTHS[month - 1]} {year}
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Create monthly spending limits per category to stay ahead of overspending.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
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
              <div
                key={b._id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {b.category}
                    </h3>
                    <span
                      className={`mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                    >
                      {meta.label} · {b.percentage}%
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(b)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                      aria-label={`Edit ${b.category} budget`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(b)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      aria-label={`Delete ${b.category} budget`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${meta.bar}`}
                    style={{ width: `${Math.min(100, b.percentage)}%` }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                  <span>
                    Spent:{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {formatMinorCurrency(b.spentMinor, currency)}
                    </strong>
                  </span>
                  <span>
                    Limit:{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {formatMinorCurrency(b.monthlyLimitMinor, currency)}
                    </strong>
                  </span>
                  <span
                    className={
                      b.remainingMinor >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'font-semibold text-rose-600 dark:text-rose-400'
                    }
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

      {/* Create / Edit Budget Modal */}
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
              {editingBudget ? 'Edit Monthly Budget' : 'Create Monthly Budget'}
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
          <form onSubmit={handleSaveBudget} className="space-y-4 p-6">
            {formError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Expense Category
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                disabled={Boolean(editingBudget)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {expenseCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Monthly Limit ({currency})
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={formLimit}
                onChange={(e) => setFormLimit(e.target.value)}
                placeholder="e.g. 5000"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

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
