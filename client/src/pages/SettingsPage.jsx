import { useCallback, useEffect, useState } from 'react';
import { Monitor, Sun, Moon, Loader2, Plus, Trash2, Tag } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  getCategories,
  addCustomCategory,
  deleteCustomCategory,
} from '../services/transactionService';

export default function SettingsPage() {
  const { preference, systemScheme, setPreference } = useTheme();
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [preferredCurrency, setPreferredCurrency] = useState(user?.preferredCurrency || 'INR');
  const [timezone, setTimezone] = useState(user?.timezone || 'Asia/Kolkata');
  const [allowDescriptions, setAllowDescriptions] = useState(
    Boolean(user?.aiPrivacyConsent?.allowTransactionDescriptions)
  );
  const [saving, setSaving] = useState(false);

  // Custom categories state
  const [customCategories, setCustomCategories] = useState({ expense: [], income: [] });
  const [newCatType, setNewCatType] = useState('expense');
  const [newCatName, setNewCatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const res = await getCategories();
      setCustomCategories(res.data?.custom || { expense: [], income: [] });
    } catch {
      // ignore initial load error
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const themeOptions = [
    {
      value: 'system',
      label: `System (${systemScheme === 'dark' ? 'Dark' : 'Light'})`,
      icon: Monitor,
    },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
  ];

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        preferredCurrency,
        timezone,
        aiPrivacyConsent: {
          allowTransactionDescriptions: allowDescriptions,
        },
      });
      showToast('Profile and preferences saved.');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update preferences.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCategory(e) {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (trimmed.length < 2) {
      showToast('Category name must be at least 2 characters.', 'error');
      return;
    }
    setAddingCat(true);
    try {
      const res = await addCustomCategory({ type: newCatType, name: trimmed });
      setCustomCategories(res.data?.custom || { expense: [], income: [] });
      setNewCatName('');
      showToast(`Added custom ${newCatType} category "${trimmed}".`);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not add category.', 'error');
    } finally {
      setAddingCat(false);
    }
  }

  async function handleRemoveCategory(type, catName) {
    try {
      const res = await deleteCustomCategory({ type, name: catName });
      setCustomCategories(res.data?.custom || { expense: [], income: [] });
      showToast(`Removed custom category "${catName}".`, 'info');
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not remove category.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      {/* Appearance */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Appearance</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Choose how SpendWise looks on this device. System follows your operating system theme.
        </p>

        <div className="mt-4 grid max-w-lg grid-cols-3 gap-3">
          {themeOptions.map(({ value, label, icon: Icon }) => {
            const active = preference === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setPreference(value)}
                aria-pressed={active}
                className={`flex flex-col items-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition-colors ${
                  active
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                <span className="text-xs sm:text-sm">{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Profile, Currency & AI Privacy */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Profile, Currency &amp; Privacy
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your display name, default currency, timezone, and AI privacy consent.
        </p>

        <form onSubmit={handleSaveProfile} className="mt-5 max-w-xl space-y-4">
          <div>
            <label
              htmlFor="settings-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Full name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-currency"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Preferred currency
              </label>
              <select
                id="settings-currency"
                value={preferredCurrency}
                onChange={(e) => setPreferredCurrency(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="INR">INR (₹) — Indian Rupee</option>
                <option value="USD">USD ($) — US Dollar</option>
                <option value="EUR">EUR (€) — Euro</option>
                <option value="GBP">GBP (£) — British Pound</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-timezone"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Timezone
              </label>
              <select
                id="settings-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
            <input
              type="checkbox"
              checked={allowDescriptions}
              onChange={(e) => setAllowDescriptions(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-sm text-slate-700 dark:text-slate-300">
              <span className="block font-medium text-slate-900 dark:text-white">
                Allow AI categorisation of ambiguous transaction descriptions
              </span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                When disabled, only anonymised category totals are used for AI insights and
                rule-based categorisation is used for imports.
              </span>
            </span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
          </button>
        </form>
      </section>

      {/* Custom Categories Manager */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <Tag className="h-4.5 w-4.5 text-emerald-500" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Custom Categories
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Add personal expense or income categories alongside SpendWise&apos;s predefined list.
        </p>

        <form onSubmit={handleAddCategory} className="mt-4 flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Category type"
            value={newCatType}
            onChange={(e) => setNewCatType(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name (e.g. Pet Care)"
            className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="submit"
            disabled={addingCat}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </form>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {['expense', 'income'].map((type) => (
            <div
              key={type}
              className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Custom {type} Categories
              </h3>
              {customCategories[type]?.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  No custom {type} categories added yet.
                </p>
              ) : (
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {customCategories[type].map((cat) => (
                    <li
                      key={cat}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700"
                    >
                      <span>{cat}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(type, cat)}
                        className="text-slate-400 hover:text-rose-500"
                        aria-label={`Remove ${cat}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
