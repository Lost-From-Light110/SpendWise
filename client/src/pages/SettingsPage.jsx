import { useCallback, useEffect, useState } from 'react';
import { Monitor, Sun, Moon, Loader2, Plus, Trash2, Tag, Palette, UserCheck } from 'lucide-react';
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
      label: `System (${systemScheme === 'dark' ? 'Twilight' : 'Mist'})`,
      icon: Monitor,
    },
    { value: 'light', label: 'Lavender Mist', icon: Sun },
    { value: 'dark', label: 'Twilight Indigo', icon: Moon },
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
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-aurora-primary">
          Settings
        </h2>
        <p className="mt-0.5 text-sm text-aurora-muted">
          Personalise your Aurora theme, currency, privacy controls, and custom categories.
        </p>
      </div>

      {/* Appearance */}
      <section className="aurora-card p-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white">
            <Palette className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-aurora-primary">Appearance</h3>
            <p className="text-xs text-aurora-muted">
              Balanced eye-friendly light &amp; dark palettes.
            </p>
          </div>
        </div>

        <div className="mt-4 grid max-w-xl grid-cols-3 gap-2 sm:gap-3">
          {themeOptions.map(({ value, label, icon: Icon }) => {
            const active = preference === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setPreference(value)}
                aria-pressed={active}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center font-semibold transition-all sm:gap-2 sm:px-3 sm:py-3.5 ${
                  active ? 'aurora-btn-primary' : 'aurora-btn-secondary'
                }`}
              >
                <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                <span className="text-[11px] leading-tight sm:text-sm">{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Profile, Currency & AI Privacy */}
      <section className="aurora-card p-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white">
            <UserCheck className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-aurora-primary">
              Profile, Currency &amp; Privacy
            </h3>
            <p className="text-xs text-aurora-muted">
              Manage your display name, default currency, timezone, and AI consent.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-5 max-w-xl space-y-4">
          <div>
            <label
              htmlFor="settings-name"
              className="block text-xs font-semibold text-aurora-secondary uppercase"
            >
              Full name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-currency"
                className="block text-xs font-semibold text-aurora-secondary uppercase"
              >
                Preferred currency
              </label>
              <select
                id="settings-currency"
                value={preferredCurrency}
                onChange={(e) => setPreferredCurrency(e.target.value)}
                className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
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
                className="block text-xs font-semibold text-aurora-secondary uppercase"
              >
                Timezone
              </label>
              <select
                id="settings-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="aurora-input mt-1.5 block w-full px-3.5 py-2 text-sm"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
              </select>
            </div>
          </div>

          <label className="aurora-panel flex items-start gap-3 p-3.5">
            <input
              type="checkbox"
              checked={allowDescriptions}
              onChange={(e) => setAllowDescriptions(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-violet-400 text-violet-600 focus:ring-violet-500"
            />
            <span className="text-sm text-aurora-secondary">
              <span className="block font-semibold text-aurora-primary">
                Allow AI categorisation of ambiguous transaction descriptions
              </span>
              <span className="mt-0.5 block text-xs text-aurora-muted">
                When disabled, only anonymised category totals are used for AI insights and
                rule-based categorisation is used for imports.
              </span>
            </span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="aurora-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
          </button>
        </form>
      </section>

      {/* Custom Categories Manager */}
      <section className="aurora-card p-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-white">
            <Tag className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-aurora-primary">
              Custom Categories
            </h3>
            <p className="text-xs text-aurora-muted">
              Add personal expense or income categories alongside SpendWise&apos;s predefined list.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddCategory} className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <select
            aria-label="Category type"
            value={newCatType}
            onChange={(e) => setNewCatType(e.target.value)}
            className="aurora-input w-full px-3 py-2 text-sm sm:w-auto"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <input
            type="text"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name (e.g. Pet Care)"
            className="aurora-input min-w-0 flex-1 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={addingCat}
            className="aurora-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60 sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </form>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {['expense', 'income'].map((type) => (
            <div key={type} className="aurora-panel p-4">
              <h4 className="text-xs font-bold tracking-wider text-aurora-muted uppercase">
                Custom {type} Categories
              </h4>
              {customCategories[type]?.length === 0 ? (
                <p className="mt-2 text-xs text-aurora-muted">
                  No custom {type} categories added yet.
                </p>
              ) : (
                <ul className="mt-2.5 flex flex-wrap gap-2">
                  {customCategories[type].map((cat) => (
                    <li
                      key={cat}
                      className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/14 px-3 py-1 text-xs font-semibold text-violet-800 dark:text-violet-200"
                    >
                      <span>{cat}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(type, cat)}
                        className="opacity-70 hover:text-rose-500 hover:opacity-100"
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
