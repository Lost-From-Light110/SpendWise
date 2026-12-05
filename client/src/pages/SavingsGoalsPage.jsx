import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Target,
  CheckCircle2,
  Loader2,
  X,
  AlertCircle,
  PiggyBank,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getGoals, createGoal, updateGoal, deleteGoal } from '../services/budgetGoalService';
import { formatMinorCurrency, formatTransactionDate, toDateInputValue } from '../utils/currency';
import ConfirmDialog from '../components/ConfirmDialog';

export default function SavingsGoalsPage() {
  const { user } = useAuth();
  const currency = user?.preferredCurrency || 'INR';
  const timezone = user?.timezone || 'Asia/Kolkata';

  const [goals, setGoals] = useState([]);
  const [summary, setSummary] = useState({
    goalCount: 0,
    completedCount: 0,
    totalTargetMinor: 0,
    totalSavedMinor: 0,
    totalRemainingMinor: 0,
    overallPercentage: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create / Edit Goal modal
  const goalDialogRef = useRef(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [form, setForm] = useState({
    name: '',
    targetAmount: '',
    currentAmount: '0',
    targetDate: toDateInputValue(),
    description: '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Quick Progress modal
  const progressDialogRef = useRef(null);
  const [progressGoal, setProgressGoal] = useState(null);
  const [addAmount, setAddAmount] = useState('');
  const [updatingProgress, setUpdatingProgress] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadGoals = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getGoals(currency);
      setGoals(res.data?.goals || []);
      setSummary(
        res.data?.summary || {
          goalCount: 0,
          completedCount: 0,
          totalTargetMinor: 0,
          totalSavedMinor: 0,
          totalRemainingMinor: 0,
          overallPercentage: 0,
        }
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load savings goals.');
    } finally {
      setLoading(false);
    }
  }, [currency]);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  useEffect(() => {
    const d = goalDialogRef.current;
    if (!d) return;
    if (goalModalOpen && !d.open) d.showModal();
    if (!goalModalOpen && d.open) d.close();
  }, [goalModalOpen]);

  useEffect(() => {
    const d = progressDialogRef.current;
    if (!d) return;
    if (progressGoal && !d.open) d.showModal();
    if (!progressGoal && d.open) d.close();
  }, [progressGoal]);

  function openCreateModal() {
    setEditingGoal(null);
    setFormError('');
    const nextYear = new Date();
    nextYear.setMonth(nextYear.getMonth() + 6);
    setForm({
      name: '',
      targetAmount: '',
      currentAmount: '0',
      targetDate: toDateInputValue(nextYear),
      description: '',
    });
    setGoalModalOpen(true);
  }

  function openEditModal(goal) {
    setEditingGoal(goal);
    setFormError('');
    setForm({
      name: goal.name,
      targetAmount: (goal.targetAmountMinor / 100).toFixed(2),
      currentAmount: (goal.currentAmountMinor / 100).toFixed(2),
      targetDate: toDateInputValue(goal.targetDate),
      description: goal.description || '',
    });
    setGoalModalOpen(true);
  }

  async function handleSaveGoal(e) {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Goal name is required.');
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(form.targetAmount.trim()) || Number(form.targetAmount) <= 0) {
      setFormError('Enter a valid target amount greater than zero.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        targetAmount: form.targetAmount.trim(),
        currentAmount: form.currentAmount.trim() || '0',
        targetDate: form.targetDate,
        description: form.description.trim(),
        currency,
      };
      if (editingGoal?._id) {
        await updateGoal(editingGoal._id, payload);
      } else {
        await createGoal(payload);
      }
      setGoalModalOpen(false);
      await loadGoals();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save goal.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddProgress(e) {
    e.preventDefault();
    if (!progressGoal?._id) return;
    if (!/^\d+(\.\d{1,2})?$/.test(addAmount.trim()) || Number(addAmount) <= 0) {
      setError('Enter a valid contribution amount greater than zero.');
      return;
    }

    setUpdatingProgress(true);
    setError('');
    try {
      await updateGoal(progressGoal._id, { addAmount: addAmount.trim() });
      setProgressGoal(null);
      setAddAmount('');
      await loadGoals();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update goal progress.');
    } finally {
      setUpdatingProgress(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget?._id) return;
    setDeleting(true);
    try {
      await deleteGoal(deleteTarget._id);
      setDeleteTarget(null);
      await loadGoals();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete goal.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Savings Goals
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Define personal savings targets and track your progress manually.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950"
        >
          <Plus className="h-4 w-4" />
          <span>New Goal</span>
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
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Saved</p>
          <p className="mt-1.5 text-xl font-semibold text-emerald-600 dark:text-emerald-400">
            {formatMinorCurrency(summary.totalSavedMinor, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Target</p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-white">
            {formatMinorCurrency(summary.totalTargetMinor, currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overall Progress</p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-white">
            {summary.overallPercentage}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed Goals</p>
          <p className="mt-1.5 text-xl font-semibold text-slate-900 dark:text-white">
            {summary.completedCount} / {summary.goalCount}
          </p>
        </div>
      </div>

      {/* Goal Cards */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          <span>Loading savings goals...</span>
        </div>
      ) : goals.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
            <Target className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
            No savings goals yet
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Set targets like an emergency fund, new laptop, or vacation and update your progress as
            you save.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            <span>Create your first goal</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {goals.map((goal) => (
            <div
              key={goal._id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {goal.name}
                    </h3>
                    {goal.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                        {goal.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(goal)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                      aria-label={`Edit ${goal.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(goal)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      aria-label={`Delete ${goal.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatMinorCurrency(goal.currentAmountMinor, currency)} saved
                    </span>
                    <span className="font-medium text-slate-600 dark:text-slate-300">
                      {goal.progressPercentage}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${goal.progressPercentage}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Target: {formatMinorCurrency(goal.targetAmountMinor, currency)}</span>
                    <span>
                      {goal.isCompleted
                        ? 'Goal reached!'
                        : `${formatMinorCurrency(goal.remainingMinor, currency)} remaining`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                <span className="text-slate-500 dark:text-slate-400">
                  Due {formatTransactionDate(goal.targetDate, timezone)}
                </span>

                {goal.isCompleted ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Completed
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setProgressGoal(goal);
                      setAddAmount('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300"
                  >
                    <PiggyBank className="h-3.5 w-3.5" />
                    <span>Add Progress</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      {goalModalOpen && (
        <dialog
          ref={goalDialogRef}
          onCancel={(e) => {
            e.preventDefault();
            if (!saving) setGoalModalOpen(false);
          }}
          onClick={(e) => {
            if (e.target === goalDialogRef.current && !saving) setGoalModalOpen(false);
          }}
          className="m-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
            </h3>
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSaveGoal} className="space-y-4 p-6">
            {formError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Goal Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Emergency Fund"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Target Amount ({currency}) *
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={form.targetAmount}
                  onChange={(e) => setForm((p) => ({ ...p, targetAmount: e.target.value }))}
                  placeholder="100000"
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Saved So Far ({currency})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.currentAmount}
                  onChange={(e) => setForm((p) => ({ ...p, currentAmount: e.target.value }))}
                  placeholder="0"
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Target Date *
              </label>
              <input
                type="date"
                required
                value={form.targetDate}
                onChange={(e) => setForm((p) => ({ ...p, targetDate: e.target.value }))}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Description
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Optional note about this goal..."
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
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
                <span>{editingGoal ? 'Save Changes' : 'Create Goal'}</span>
              </button>
            </div>
          </form>
        </dialog>
      )}

      {/* Quick Progress Update Modal */}
      {progressGoal && (
        <dialog
          ref={progressDialogRef}
          onCancel={(e) => {
            e.preventDefault();
            if (!updatingProgress) setProgressGoal(null);
          }}
          onClick={(e) => {
            if (e.target === progressDialogRef.current && !updatingProgress) setProgressGoal(null);
          }}
          className="m-auto w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Add Progress — {progressGoal.name}
            </h3>
            <button
              type="button"
              onClick={() => setProgressGoal(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
          <form onSubmit={handleAddProgress} className="space-y-4 p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Record a manual savings contribution toward this goal. SpendWise does not move money
              automatically.
            </p>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Amount to Add ({currency})
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={addAmount}
                onChange={(e) => setAddAmount(e.target.value)}
                placeholder="e.g. 5000"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setProgressGoal(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatingProgress}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {updatingProgress && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Update Saved Amount</span>
              </button>
            </div>
          </form>
        </dialog>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete savings goal?"
        message={`Permanently delete "${deleteTarget?.name || ''}"?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
