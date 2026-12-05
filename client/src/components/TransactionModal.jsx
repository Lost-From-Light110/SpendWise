import { useEffect, useRef, useState } from 'react';
import { X, Loader2, Plus, AlertCircle } from 'lucide-react';
import { PAYMENT_METHODS, toDateInputValue } from '../utils/currency';

export default function TransactionModal({
  open,
  initialData = null,
  categories,
  currency = 'INR',
  onAddCustomCategory,
  onSave,
  onClose,
}) {
  const dialogRef = useRef(null);
  const isEditing = Boolean(initialData?._id);

  const [form, setForm] = useState({
    type: 'expense',
    title: '',
    amount: '',
    category: 'Food & Dining',
    transactionDate: toDateInputValue(),
    paymentMethod: 'UPI',
    description: '',
    notes: '',
  });
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setShowAddCategory(false);
    setNewCategoryName('');

    if (initialData) {
      setForm({
        type: initialData.type || 'expense',
        title: initialData.title || '',
        amount:
          initialData.amountMinor !== undefined
            ? (initialData.amountMinor / 100).toFixed(2)
            : '',
        category: initialData.category || 'Other',
        transactionDate: toDateInputValue(initialData.transactionDate),
        paymentMethod: initialData.paymentMethod || 'UPI',
        description: initialData.description || '',
        notes: initialData.notes || '',
      });
    } else {
      const defaultExpenseCat = categories?.expense?.[0] || 'Food & Dining';
      setForm({
        type: 'expense',
        title: '',
        amount: '',
        category: defaultExpenseCat,
        transactionDate: toDateInputValue(),
        paymentMethod: 'UPI',
        description: '',
        notes: '',
      });
    }
  }, [open, initialData, categories]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  const availableCategories =
    form.type === 'income' ? categories?.income || ['Salary'] : categories?.expense || ['Other'];

  function handleTypeChange(nextType) {
    const list =
      nextType === 'income'
        ? categories?.income || ['Salary']
        : categories?.expense || ['Food & Dining'];
    setForm((prev) => ({
      ...prev,
      type: nextType,
      category: list.includes(prev.category) ? prev.category : list[0],
    }));
  }

  async function handleCreateCategory() {
    const trimmed = newCategoryName.trim();
    if (trimmed.length < 2) {
      setError('Custom category name must be at least 2 characters.');
      return;
    }
    setAddingCategory(true);
    setError('');
    try {
      await onAddCustomCategory({ type: form.type, name: trimmed });
      setForm((prev) => ({ ...prev, category: trimmed }));
      setNewCategoryName('');
      setShowAddCategory(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add custom category.');
    } finally {
      setAddingCategory(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!form.title.trim()) {
      setError('Please enter a transaction title.');
      return;
    }

    if (!/^\d+(\.\d{1,2})?$/.test(form.amount.trim())) {
      setError('Enter a valid non-negative amount with up to 2 decimal places.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        type: form.type,
        title: form.title.trim(),
        amount: form.amount.trim(),
        currency,
        category: form.category,
        transactionDate: form.transactionDate,
        paymentMethod: form.paymentMethod,
        description: form.description.trim(),
        notes: form.notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save transaction.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !submitting) {
          onClose();
        }
      }}
      className="m-auto w-full max-w-lg rounded-3xl p-0"
    >
      <div
        className="flex items-center justify-between border-b px-6 py-4"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <h2 className="font-display text-lg font-bold text-aurora-primary">
          {isEditing ? 'Edit Transaction' : 'Add Transaction'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="rounded-xl p-1.5 text-aurora-muted hover:bg-violet-500/10 hover:text-aurora-primary"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-6" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        {/* Income / Expense segmented toggle */}
        <div className="aurora-panel grid grid-cols-2 gap-1.5 p-1">
          <button
            type="button"
            onClick={() => handleTypeChange('expense')}
            className={`rounded-xl py-2 text-sm font-semibold transition-all ${
              form.type === 'expense'
                ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-md shadow-rose-500/25'
                : 'text-aurora-secondary hover:text-aurora-primary'
            }`}
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('income')}
            className={`rounded-xl py-2 text-sm font-semibold transition-all ${
              form.type === 'income'
                ? 'bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/25'
                : 'text-aurora-secondary hover:text-aurora-primary'
            }`}
          >
            Income
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="tx-title" className="block text-xs font-semibold text-aurora-secondary uppercase">
              Title *
            </label>
            <input
              id="tx-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder={form.type === 'income' ? 'e.g. Monthly Salary' : 'e.g. Swiggy Dinner'}
              className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="tx-amount" className="block text-xs font-semibold text-aurora-secondary uppercase">
              Amount ({currency}) *
            </label>
            <input
              id="tx-amount"
              type="text"
              inputMode="decimal"
              required
              value={form.amount}
              onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
              placeholder="0.00"
              className="aurora-input tabular-nums mt-1.5 block w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="tx-date" className="block text-xs font-semibold text-aurora-secondary uppercase">
              Date *
            </label>
            <input
              id="tx-date"
              type="date"
              required
              value={form.transactionDate}
              onChange={(e) => setForm((p) => ({ ...p, transactionDate: e.target.value }))}
              className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="tx-category" className="block text-xs font-semibold text-aurora-secondary uppercase">
                Category *
              </label>
              <button
                type="button"
                onClick={() => setShowAddCategory((prev) => !prev)}
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-violet-600 hover:text-fuchsia-600 dark:text-violet-300"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Custom</span>
              </button>
            </div>
            <select
              id="tx-category"
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="aurora-input mt-1.5 block w-full px-3 py-2 text-sm"
            >
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tx-payment" className="block text-xs font-semibold text-aurora-secondary uppercase">
              Payment Method
            </label>
            <select
              id="tx-payment"
              value={form.paymentMethod}
              onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
              className="aurora-input mt-1.5 block w-full px-3 py-2 text-sm"
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </div>

          {showAddCategory && (
            <div className="aurora-panel flex items-center gap-2 p-2.5 sm:col-span-2">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder={`New ${form.type} category name`}
                className="aurora-input flex-1 px-3 py-1.5 text-sm"
              />
              <button
                type="button"
                disabled={addingCategory}
                onClick={handleCreateCategory}
                className="aurora-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
              >
                {addingCategory ? 'Adding...' : 'Add'}
              </button>
            </div>
          )}

          <div className="sm:col-span-2">
            <label htmlFor="tx-desc" className="block text-xs font-semibold text-aurora-secondary uppercase">
              Description
            </label>
            <input
              id="tx-desc"
              type="text"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Merchant or short summary"
              className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="tx-notes" className="block text-xs font-semibold text-aurora-secondary uppercase">
              Optional Notes
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Any extra details..."
              className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div
          className="flex justify-end gap-3 border-t pt-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="aurora-btn-secondary rounded-xl px-4 py-2 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="aurora-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isEditing ? 'Save Changes' : 'Add Transaction'}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
