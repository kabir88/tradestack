'use client';

import { useState } from 'react';
import { MdClose } from 'react-icons/md';
import { api, ApiError } from '@/lib/api';
import { currencySymbol } from '@/lib/money';
import type { Location, Variant } from '@/lib/products';

const input =
  'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent bg-white';

const TYPES = [
  { value: 'PURCHASE', label: 'Received stock', hint: 'New stock arrived from a supplier', sign: 1 },
  { value: 'SALE', label: 'Sold', hint: 'Sold outside the online store', sign: -1 },
  { value: 'RETURN', label: 'Customer return', hint: 'Came back into stock', sign: 1 },
  { value: 'DAMAGE', label: 'Damaged or lost', hint: 'Removed from stock', sign: -1 },
  { value: 'ADJUSTMENT', label: 'Correct the count', hint: 'Set what you actually counted', sign: 0 },
] as const;

interface Props {
  variant: Variant;
  variantLabel: string;
  unit: string;
  locations: Location[];
  /** Current on-hand quantity per location id. */
  onHandByLocation: Record<string, number>;
  onClose: () => void;
  onSaved: () => void;
}

export function StockChangeModal({ variant, variantLabel, unit, locations, onHandByLocation, onClose, onSaved }: Props) {
  const defaultLocation = locations.find((l) => l.isDefault)?.id ?? locations[0]?.id ?? '';
  const [type, setType] = useState<(typeof TYPES)[number]['value']>('PURCHASE');
  const [locationId, setLocationId] = useState(defaultLocation);
  const [amount, setAmount] = useState('');
  const [unitCost, setUnitCost] = useState(String(variant.costPrice ?? ''));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const current = onHandByLocation[locationId] ?? 0;
  const n = Number(amount);
  const valid = amount.trim() !== '' && Number.isInteger(n) && n >= 0 && (type === 'ADJUSTMENT' || n > 0);
  const t = TYPES.find((x) => x.value === type)!;
  const after = !valid ? null : type === 'ADJUSTMENT' ? n : current + t.sign * n;

  async function save() {
    setError('');
    if (!valid || after === null) { setError('Enter a whole number'); return; }
    if (after < 0) { setError(`Only ${current} in stock at this location`); return; }
    const quantity = type === 'ADJUSTMENT' ? n - current : n;
    if (quantity === 0) { setError('That is already the count'); return; }
    setSaving(true);
    try {
      await api.post('/stock/movements', {
        variantId: variant.id,
        locationId: locationId || null,
        type,
        quantity,
        unitCost: type === 'PURCHASE' && unitCost.trim() !== '' ? Number(unitCost) : null,
        note: note.trim() || null,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save the stock change');
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-gray-900">Change stock</h2>
            <p className="text-xs text-gray-500 truncate">{variantLabel}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><MdClose className="text-xl" /></button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div className="grid grid-cols-1 gap-2">
            {TYPES.map((x) => (
              <label key={x.value} className={`flex items-start gap-3 rounded-lg border px-3 py-2.5 cursor-pointer ${type === x.value ? 'border-[#D97706] bg-amber-50/50' : 'border-gray-200'}`}>
                <input type="radio" name="type" className="mt-1 accent-[#D97706]" checked={type === x.value} onChange={() => setType(x.value)} />
                <span>
                  <span className="block text-sm font-medium text-gray-900">{x.label}</span>
                  <span className="block text-xs text-gray-500">{x.hint}</span>
                </span>
              </label>
            ))}
          </div>

          {locations.length > 1 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Location</label>
              <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className={input}>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{type === 'ADJUSTMENT' ? 'Counted' : 'How many'}</label>
              <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={input} placeholder="0" autoFocus />
            </div>
            {type === 'PURCHASE' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Cost each ({currencySymbol()})</label>
                <input inputMode="decimal" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className={input} />
              </div>
            )}
          </div>

          <p className="text-sm text-gray-600">
            In stock now: <span className="font-medium text-gray-900">{current} {unit}</span>
            {after !== null && <> → after: <span className={`font-semibold ${after < 0 ? 'text-red-600' : 'text-gray-900'}`}>{after} {unit}</span></>}
          </p>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Note</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} className={input} placeholder="Optional, e.g. invoice number" />
          </div>

          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2.5">{error}</div>}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="button" onClick={() => { void save(); }} disabled={saving || !valid} className="flex-1 px-4 py-2.5 text-sm font-medium bg-[#D97706] hover:bg-[#B45309] text-white rounded-lg disabled:opacity-50">
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
