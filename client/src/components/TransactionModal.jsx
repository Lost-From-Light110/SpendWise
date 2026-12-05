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
      className="m-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          {isEditing ? 'Edit Transaction' : 'Add Transaction'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 p-6" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Income / Expense segmented toggle */}
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => handleTypeChange('expense')}
            className={`rounded-md py-2 text-sm font-semibold transition-colors ${
              form.type === 'expense'
                ? 'bg-white text-rose-600 shadow-xs dark:bg-slate-900 dark:text-rose-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('income')}
            className={`rounded-md py-2 text-sm font-semibold transition-colors ${
              form.type === 'income'
                ? 'bg-white text-emerald-600 shadow-xs dark:bg-slate-900 dark:text-emerald-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Income
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="tx-title"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Title *
            </label>
            <input
              id="tx-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder={form.type === 'income' ? 'e.g. Monthly Salary' : 'e.g. Swiggy Dinner'}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="tx-amount"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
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
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="tx-date"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Date *
            </label>
            <input
              id="tx-date"
              type="date"
              required
              value={form.transactionDate}
              onChange={(e) => setForm((p) => ({ ...p, transactionDate: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="tx-category"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Category *
              </label>
              <button
                type="button"
                onClick={() => setShowAddCategory((prev) => !prev)}
                className="inline-flex items-center gap-0.5 text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Custom</span>
              </button>
            </div>
            <select
              id="tx-category"
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tx-payment"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Payment Method
            </label>
            <select
              id="tx-payment"
              value={form.paymentMethod}
              onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </div>

          {showAddCategory && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 sm:col-span-2 dark:border-slate-700 dark:bg-slate-800/60">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder={`New ${form.type} category name`}
                className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="button"
                disabled={addingCategory}
                onClick={handleCreateCategory}
                className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {addingCategory ? 'Adding...' : 'Add'}
              </button>
            </div>
          )}

          <div className="sm:col-span-2">
            <label
              htmlFor="tx-desc"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <input
              id="tx-desc"
              type="text"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Merchant or short summary"
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="tx-notes"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Optional Notes
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Any extra details..."
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isEditing ? 'Save Changes' : 'Add Transaction'}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
}
