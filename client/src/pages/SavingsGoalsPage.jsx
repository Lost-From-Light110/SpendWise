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

  const progressDialogRef = useRef(null);
  const [progressGoal, setProgressGoal] = useState(null);
  const [addAmount, setAddAmount] = useState('');
  const [updatingProgress, setUpdatingProgress] = useState(false);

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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-aurora-primary">
            Savings Goals
          </h2>
          <p className="mt-0.5 text-sm text-aurora-muted">
            Define personal milestones and track your savings progress manually.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="aurora-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          <span>New Goal</span>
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
            Total Saved
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-teal-600 dark:text-teal-300">
            {formatMinorCurrency(summary.totalSavedMinor, currency)}
          </p>
        </div>
        <div className="aurora-card aurora-card-interactive stagger-2 p-5">
          <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
            Total Target
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-aurora-primary">
            {formatMinorCurrency(summary.totalTargetMinor, currency)}
          </p>
        </div>
        <div className="aurora-card aurora-card-interactive stagger-3 p-5">
          <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
            Overall Progress
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-violet-600 dark:text-violet-300">
            {summary.overallPercentage}%
          </p>
        </div>
        <div className="aurora-card aurora-card-interactive stagger-4 p-5">
          <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
            Completed Goals
          </p>
          <p className="font-display tabular-nums mt-2 text-2xl font-bold text-aurora-primary">
            {summary.completedCount} / {summary.goalCount}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-aurora-muted">
          <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
          <span>Loading savings goals...</span>
        </div>
      ) : goals.length === 0 ? (
        <div className="aurora-card flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="aurora-panel flex h-14 w-14 items-center justify-center rounded-2xl text-violet-500">
            <Target className="h-6 w-6" />
          </div>
          <h3 className="font-display mt-4 text-base font-bold text-aurora-primary">
            No savings goals yet
          </h3>
          <p className="mt-1 max-w-sm text-sm text-aurora-muted">
            Set targets like an emergency fund, new laptop, or vacation and update your progress as
            you save.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="aurora-btn-primary mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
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
              className="aurora-card aurora-card-interactive flex flex-col justify-between p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-aurora-primary">
                      {goal.name}
                    </h3>
                    {goal.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-aurora-muted">
                        {goal.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(goal)}
                      className="rounded-xl p-1.5 text-aurora-muted hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300"
                      aria-label={`Edit ${goal.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(goal)}
                      className="rounded-xl p-1.5 text-aurora-muted hover:bg-rose-500/12 hover:text-rose-500"
                      aria-label={`Delete ${goal.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="tabular-nums font-bold text-teal-600 dark:text-teal-300">
                      {formatMinorCurrency(goal.currentAmountMinor, currency)} saved
                    </span>
                    <span className="font-display tabular-nums font-bold text-violet-600 dark:text-violet-300">
                      {goal.progressPercentage}%
                    </span>
                  </div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-violet-500/12">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${
                        goal.isCompleted
                          ? 'from-teal-400 to-emerald-500'
                          : 'from-indigo-500 via-violet-500 to-cyan-400'
                      }`}
                      style={{ width: `${goal.progressPercentage}%` }}
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-aurora-muted">
                    <span className="tabular-nums">
                      Target: {formatMinorCurrency(goal.targetAmountMinor, currency)}
                    </span>
                    <span className="tabular-nums">
                      {goal.isCompleted
                        ? 'Goal reached!'
                        : `${formatMinorCurrency(goal.remainingMinor, currency)} left`}
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="mt-5 flex items-center justify-between border-t pt-3.5 text-xs"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span className="text-aurora-muted">
                  Due {formatTransactionDate(goal.targetDate, timezone)}
                </span>

                {goal.isCompleted ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/14 px-2.5 py-1 font-bold text-teal-700 dark:text-teal-300">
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
                    className="aurora-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold"
                  >
                    <PiggyBank className="h-3.5 w-3.5 text-violet-500" />
                    <span>Add Progress</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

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
          className="m-auto w-full max-w-md rounded-3xl p-0"
        >
          <div
            className="flex items-center justify-between border-b px-6 py-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h3 className="font-display text-base font-bold text-aurora-primary">
              {editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
            </h3>
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="rounded-xl p-1 text-aurora-muted hover:bg-violet-500/10"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSaveGoal} className="space-y-4 p-6">
            {formError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                Goal Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Emergency Fund"
                className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                  Target ({currency}) *
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={form.targetAmount}
                  onChange={(e) => setForm((p) => ({ ...p, targetAmount: e.target.value }))}
                  placeholder="100000"
                  className="aurora-input tabular-nums mt-1.5 block w-full px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                  Saved So Far ({currency})
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={form.currentAmount}
                  onChange={(e) => setForm((p) => ({ ...p, currentAmount: e.target.value }))}
                  placeholder="0"
                  className="aurora-input tabular-nums mt-1.5 block w-full px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                Target Date *
              </label>
              <input
                type="date"
                required
                value={form.targetDate}
                onChange={(e) => setForm((p) => ({ ...p, targetDate: e.target.value }))}
                className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                Description
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Optional note about this goal..."
                className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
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
                <span>{editingGoal ? 'Save Changes' : 'Create Goal'}</span>
              </button>
            </div>
          </form>
        </dialog>
      )}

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
          className="m-auto w-full max-w-sm rounded-3xl p-0"
        >
          <div
            className="flex items-center justify-between border-b px-5 py-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h3 className="font-display text-base font-bold text-aurora-primary">
              Add Progress — {progressGoal.name}
            </h3>
            <button
              type="button"
              onClick={() => setProgressGoal(null)}
              className="rounded-xl p-1 text-aurora-muted hover:bg-violet-500/10"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
          <form onSubmit={handleAddProgress} className="space-y-4 p-5">
            <p className="text-xs text-aurora-muted">
              Record a manual savings contribution toward this goal. SpendWise does not move money
              automatically.
            </p>
            <div>
              <label className="block text-xs font-semibold text-aurora-secondary uppercase">
                Amount to Add ({currency})
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={addAmount}
                onChange={(e) => setAddAmount(e.target.value)}
                placeholder="e.g. 5000"
                className="aurora-input tabular-nums mt-1.5 block w-full px-3.5 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setProgressGoal(null)}
                className="aurora-btn-secondary rounded-xl px-3.5 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatingProgress}
                className="aurora-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
              >
                {updatingProgress && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Update Saved</span>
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
