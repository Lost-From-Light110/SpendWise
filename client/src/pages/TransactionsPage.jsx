import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Upload,
  Search,
  Pencil,
  Trash2,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  Receipt,
  CheckCircle2,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getCategories,
  addCustomCategory,
} from '../services/transactionService';
import { formatMinorCurrency, formatTransactionDate } from '../utils/currency';
import TransactionModal from '../components/TransactionModal';
import ConfirmDialog from '../components/ConfirmDialog';
import CsvImportModal from '../components/CsvImportModal';

const INITIAL_FILTERS = {
  search: '',
  type: 'all',
  category: 'all',
  startDate: '',
  endDate: '',
  sortBy: 'transactionDate',
  sortOrder: 'desc',
  page: 1,
  limit: 15,
};

export default function TransactionsPage() {
  const { user } = useAuth();
  const currency = user?.preferredCurrency || 'INR';
  const timezone = user?.timezone || 'Asia/Kolkata';

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [transactions, setTransactions] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [summary, setSummary] = useState({
    totalIncomeMinor: 0,
    totalExpenseMinor: 0,
    netSavingsMinor: 0,
    savingsRate: 0,
  });
  const [categories, setCategories] = useState({ expense: [], income: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [bannerMessage, setBannerMessage] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput.trim()
          ? prev
          : { ...prev, search: searchInput.trim(), page: 1 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadCategories = useCallback(async () => {
    try {
      const res = await getCategories();
      setCategories(res.data || { expense: [], income: [] });
    } catch {
      // handled gracefully
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getTransactions(filters);
      setTransactions(res.data?.transactions || []);
      setPagination(res.data?.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 });
      setSummary(
        res.data?.summary || {
          totalIncomeMinor: 0,
          totalExpenseMinor: 0,
          netSavingsMinor: 0,
          savingsRate: 0,
        }
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load transactions.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  const filterCategoryOptions = useMemo(() => {
    if (filters.type === 'income') return categories.income || [];
    if (filters.type === 'expense') return categories.expense || [];
    return [...new Set([...(categories.expense || []), ...(categories.income || [])])];
  }, [categories, filters.type]);

  const hasActiveFilters =
    Boolean(filters.search) ||
    filters.type !== 'all' ||
    filters.category !== 'all' ||
    Boolean(filters.startDate) ||
    Boolean(filters.endDate);

  function resetFilters() {
    setSearchInput('');
    setFilters(INITIAL_FILTERS);
  }

  function handleSortChange(sortBy) {
    setFilters((prev) => ({
      ...prev,
      sortBy,
      sortOrder: prev.sortBy === sortBy && prev.sortOrder === 'desc' ? 'asc' : 'desc',
      page: 1,
    }));
  }

  async function handleSaveTransaction(payload) {
    if (editingTx?._id) {
      await updateTransaction(editingTx._id, payload);
    } else {
      await createTransaction(payload);
    }
    await loadTransactions();
  }

  async function handleAddCustomCategory(payload) {
    const res = await addCustomCategory(payload);
    if (res.data) {
      setCategories(res.data);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget?._id) return;
    setDeleting(true);
    try {
      await deleteTransaction(deleteTarget._id);
      setDeleteTarget(null);
      await loadTransactions();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete transaction.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-aurora-primary">
            Transaction Ledger
          </h2>
          <p className="mt-0.5 text-sm text-aurora-muted">
            Record, search, filter, and import your income &amp; expenses.
          </p>
        </div>

        <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:items-center">
          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="aurora-btn-secondary inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold sm:px-4 sm:text-sm"
          >
            <Upload className="h-4 w-4 text-violet-500" />
            <span>Import CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="aurora-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold sm:px-4 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Add Entry</span>
          </button>
        </div>
      </div>

      {bannerMessage && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-teal-400/40 bg-teal-500/12 px-4 py-3 text-sm font-medium text-teal-800 dark:text-teal-200">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-500" />
            <span>{bannerMessage}</span>
          </span>
          <button
            type="button"
            onClick={() => setBannerMessage('')}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="aurora-card aurora-card-interactive stagger-1 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
              Filtered Income
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-white">
              <ArrowDownLeft className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display tabular-nums mt-2.5 text-2xl font-bold text-teal-600 dark:text-teal-300">
            {formatMinorCurrency(summary.totalIncomeMinor, currency)}
          </p>
        </div>

        <div className="aurora-card aurora-card-interactive stagger-2 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
              Filtered Expenses
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-rose-400 to-pink-600 text-white">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display tabular-nums mt-2.5 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {formatMinorCurrency(summary.totalExpenseMinor, currency)}
          </p>
        </div>

        <div className="aurora-card aurora-card-interactive stagger-3 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
              Net Balance ({pagination.total})
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`font-display tabular-nums mt-2.5 text-2xl font-bold ${
              summary.netSavingsMinor >= 0
                ? 'text-aurora-primary'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatMinorCurrency(summary.netSavingsMinor, currency)}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <section className="aurora-card p-4">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-aurora-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, category, notes..."
              className="aurora-input block w-full py-2 pr-3 pl-10 text-sm"
            />
          </div>

          <select
            aria-label="Filter by transaction type"
            value={filters.type}
            onChange={(e) =>
              setFilters((p) => ({ ...p, type: e.target.value, category: 'all', page: 1 }))
            }
            className="aurora-input px-3 py-2 text-sm"
          >
            <option value="all">All Types</option>
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
          </select>

          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value, page: 1 }))}
            className="aurora-input px-3 py-2 text-sm"
          >
            <option value="all">All Categories</option>
            {filterCategoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Start date"
            value={filters.startDate}
            onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value, page: 1 }))}
            className="aurora-input px-3 py-2 text-sm"
          />

          <input
            type="date"
            aria-label="End date"
            value={filters.endDate}
            onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value, page: 1 }))}
            className="aurora-input px-3 py-2 text-sm"
          />
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 hover:text-fuchsia-600 dark:text-violet-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear filters</span>
            </button>
          </div>
        )}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Transactions Table */}
      <section className="aurora-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-aurora-muted">
            <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
            <span>Loading transactions...</span>
          </div>
        ) : transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="aurora-panel flex h-14 w-14 items-center justify-center rounded-2xl text-violet-500">
              <Receipt className="h-6 w-6" />
            </div>
            <h3 className="font-display mt-4 text-base font-bold text-aurora-primary">
              {hasActiveFilters ? 'No matching transactions' : 'No transactions yet'}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-aurora-muted">
              {hasActiveFilters
                ? 'Try adjusting or clearing your search and filter criteria.'
                : 'Start by recording your first income or expense transaction.'}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="aurora-btn-secondary mt-4 rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setModalOpen(true);
                }}
                className="aurora-btn-primary mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
              >
                <Plus className="h-4 w-4" />
                <span>Add your first transaction</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List (phones) */}
            <div className="divide-y md:hidden" style={{ borderColor: 'var(--border-subtle)' }}>
              {transactions.map((tx) => {
                const isIncome = tx.type === 'income';
                return (
                  <div
                    key={tx._id}
                    className="space-y-2.5 p-4"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-aurora-primary">{tx.title}</p>
                        {tx.description && (
                          <p className="mt-0.5 truncate text-xs text-aurora-muted">
                            {tx.description}
                          </p>
                        )}
                      </div>
                      <span
                        className={`font-display tabular-nums shrink-0 text-sm font-bold ${
                          isIncome
                            ? 'text-teal-600 dark:text-teal-300'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatMinorCurrency(tx.amountMinor, tx.currency || currency)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-aurora-muted">
                        <span className="rounded-full bg-violet-500/12 px-2.5 py-0.5 font-semibold text-violet-700 dark:text-violet-300">
                          {tx.category}
                        </span>
                        <span>{formatTransactionDate(tx.transactionDate, timezone)}</span>
                        <span>· {tx.paymentMethod}</span>
                      </div>

                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTx(tx);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-aurora-muted hover:bg-violet-500/12 hover:text-violet-600"
                          aria-label={`Edit ${tx.title}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tx)}
                          className="rounded-lg p-1.5 text-aurora-muted hover:bg-rose-500/12 hover:text-rose-500"
                          aria-label={`Delete ${tx.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet Table */}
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
                    <th className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleSortChange('transactionDate')}
                        className="inline-flex items-center gap-1 hover:text-aurora-primary"
                      >
                        <span>Date</span>
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-5 py-3.5">Transaction</th>
                    <th className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleSortChange('category')}
                        className="inline-flex items-center gap-1 hover:text-aurora-primary"
                      >
                        <span>Category</span>
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="hidden px-5 py-3.5 md:table-cell">Method</th>
                    <th className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortChange('amountMinor')}
                        className="inline-flex items-center gap-1 hover:text-aurora-primary"
                      >
                        <span>Amount</span>
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {transactions.map((tx) => {
                    const isIncome = tx.type === 'income';
                    return (
                      <tr
                        key={tx._id}
                        className="transition-colors hover:bg-violet-500/6"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <td className="px-5 py-3.5 whitespace-nowrap text-aurora-secondary">
                          {formatTransactionDate(tx.transactionDate, timezone)}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-aurora-primary">{tx.title}</div>
                          {tx.description && (
                            <div className="max-w-xs truncate text-xs text-aurora-muted">
                              {tx.description}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center rounded-full bg-violet-500/12 px-2.5 py-0.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
                            {tx.category}
                          </span>
                        </td>
                        <td className="hidden px-5 py-3.5 whitespace-nowrap text-aurora-muted md:table-cell">
                          {tx.paymentMethod}
                        </td>
                        <td
                          className={`font-display tabular-nums px-5 py-3.5 text-right font-bold whitespace-nowrap ${
                            isIncome
                              ? 'text-teal-600 dark:text-teal-300'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatMinorCurrency(tx.amountMinor, tx.currency || currency)}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTx(tx);
                                setModalOpen(true);
                              }}
                              className="rounded-xl p-1.5 text-aurora-muted hover:bg-violet-500/12 hover:text-violet-600 dark:hover:text-violet-300"
                              aria-label={`Edit ${tx.title}`}
                              title="Edit"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(tx)}
                              className="rounded-xl p-1.5 text-aurora-muted hover:bg-rose-500/12 hover:text-rose-500"
                              aria-label={`Delete ${tx.title}`}
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5 text-sm"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <p className="text-aurora-muted">
                Page <strong className="text-aurora-primary">{pagination.page}</strong> of{' '}
                <strong className="text-aurora-primary">{pagination.totalPages}</strong> (
                {pagination.total} total)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
                  className="aurora-btn-secondary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
                  className="aurora-btn-secondary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <TransactionModal
        open={modalOpen}
        initialData={editingTx}
        categories={categories}
        currency={currency}
        onAddCustomCategory={handleAddCustomCategory}
        onSave={handleSaveTransaction}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
      />

      <CsvImportModal
        open={csvModalOpen}
        categories={categories}
        currency={currency}
        timezone={timezone}
        onImported={async (msg) => {
          setBannerMessage(msg || 'Transactions imported successfully.');
          await loadTransactions();
        }}
        onClose={() => setCsvModalOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete transaction?"
        message={`Are you sure you want to permanently remove "${deleteTarget?.title || ''}"? All totals and analytics will recalculate automatically.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
