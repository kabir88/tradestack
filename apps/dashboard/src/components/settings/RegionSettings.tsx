'use client';

import { useMemo, useState } from 'react';
import {
  COUNTRIES,
  CURRENCIES,
  formatDate,
  formatMoney,
  getCountry,
  isValidTimeZone,
  resolveSettings,
  type BusinessSettings,
} from '@tradestack/types';
import { api, ApiError } from '@/lib/api';
import { getUser, setUser } from '@/lib/auth';
import { useToast } from '@/components/Toast';

const inputCls =
  'w-full border border-gray-300 rounded-md px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent bg-white';

const LOCALES = Array.from(new Set([...COUNTRIES.map((c) => c.locale), 'en-US', 'en-GB'])).sort();
const TIMEZONES = Array.from(new Set(COUNTRIES.map((c) => c.timezone))).sort();

function currencyName(code: string): string {
  try {
    const names = new Intl.DisplayNames(['en'], { type: 'currency' });
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}

export function RegionSettings() {
  const { success, error: toastError } = useToast();
  const [form, setForm] = useState<BusinessSettings>(() => resolveSettings(getUser()?.settings));
  const [saving, setSaving] = useState(false);

  const preview = useMemo(
    () => `${formatMoney(12500, form)} · ${formatMoney(99.5, form)} · ${formatDate(new Date(), form)}`,
    [form],
  );
  const timezoneValid = isValidTimeZone(form.timezone);

  function chooseCountry(code: string) {
    const c = getCountry(code);
    if (!c) return;
    // A new country brings its usual currency, timezone and number format; each can still be changed below.
    setForm((f) => ({ ...f, country: c.code, currency: c.currency, timezone: c.timezone, locale: c.locale }));
  }

  async function save() {
    if (!timezoneValid) {
      toastError('Enter a valid time zone, e.g. Europe/London');
      return;
    }
    setSaving(true);
    try {
      const res = await api.patch<{ settings: BusinessSettings }>('/auth/settings', form);
      const current = getUser();
      if (current) setUser({ ...current, settings: res.settings });
      success('Region and currency saved');
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to save region settings');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-5">
      <h2 className="text-sm font-semibold text-[#111827] mb-1">Region &amp; currency</h2>
      <p className="text-xs text-gray-500 mb-4">
        Used for prices, dates, phone numbers and tax across the dashboard and your store.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="region-country">Country</label>
          <select id="region-country" value={form.country} onChange={(e) => chooseCountry(e.target.value)} className={inputCls}>
            {COUNTRIES.slice().sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="region-currency">Currency</label>
          <select
            id="region-currency"
            value={form.currency}
            onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
            className={inputCls}
          >
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>{code} — {currencyName(code)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="region-timezone">Time zone</label>
          <input
            id="region-timezone"
            list="region-timezones"
            value={form.timezone}
            onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}
            className={`${inputCls} ${timezoneValid ? '' : 'border-red-400'}`}
          />
          <datalist id="region-timezones">
            {TIMEZONES.map((tz) => <option key={tz} value={tz} />)}
          </datalist>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="region-locale">Number &amp; date format</label>
          <select
            id="region-locale"
            value={form.locale}
            onChange={(e) => setForm((f) => ({ ...f, locale: e.target.value }))}
            className={inputCls}
          >
            {(LOCALES.includes(form.locale) ? LOCALES : [form.locale, ...LOCALES]).map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="region-taxmode">Prices are entered</label>
          <select
            id="region-taxmode"
            value={form.taxMode}
            onChange={(e) => setForm((f) => ({ ...f, taxMode: e.target.value === 'INCLUSIVE' ? 'INCLUSIVE' : 'EXCLUSIVE' }))}
            className={inputCls}
          >
            <option value="EXCLUSIVE">Before tax (tax added at checkout)</option>
            <option value="INCLUSIVE">Including tax</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5" htmlFor="region-taxrate">Default tax rate (%)</label>
          <input
            id="region-taxrate"
            type="number"
            min={0}
            max={100}
            step={0.01}
            value={form.defaultTaxRate}
            onChange={(e) => setForm((f) => ({ ...f, defaultTaxRate: Math.min(100, Math.max(0, Number(e.target.value) || 0)) }))}
            className={inputCls}
          />
        </div>
      </div>

      <p className="mt-4 text-xs text-gray-500">Preview: <span className="font-medium text-gray-700">{preview}</span></p>

      <div className="mt-5">
        <button
          onClick={() => { void save(); }}
          disabled={saving}
          className="bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-5 py-2.5 rounded-md transition-colors disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save region & currency'}
        </button>
      </div>
    </section>
  );
}
