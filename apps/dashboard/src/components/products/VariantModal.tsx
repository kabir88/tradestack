'use client';

import { useState } from 'react';
import { MdClose } from 'react-icons/md';
import { api, ApiError } from '@/lib/api';
import { currencySymbol } from '@/lib/money';
import type { TrackingMode, Variant } from '@/lib/products';

const input =
  'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent bg-white';

interface Props {
  productId: string;
  mode: TrackingMode;
  /** Edit this variant; leave out to add a new one. */
  variant?: Variant;
  onClose: () => void;
  onSaved: () => void;
}

export function VariantModal({ productId, mode, variant, onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    name: variant?.name ?? '',
    sku: variant?.sku ?? '',
    barcode: variant?.barcode ?? '',
    costPrice: variant ? String(variant.costPrice) : '',
    sellingPrice: variant ? String(variant.sellingPrice) : '',
    reorderLevel: variant ? String(variant.reorderLevel) : '',
    openingStock: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const symbol = currencySymbol();

  function set(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function save(archive?: boolean) {
    setError('');
    const n = (s: string) => (s.trim() === '' ? undefined : Number(s));
    const nums = [form.costPrice, form.sellingPrice, form.reorderLevel, form.openingStock];
    if (nums.some((v) => v.trim() !== '' && (!Number.isFinite(Number(v)) || Number(v) < 0))) {
      setError('Prices and counts must be zero or more');
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: form.name.trim(),
        sku: form.sku.trim() || null,
        barcode: form.barcode.trim() || null,
        costPrice: n(form.costPrice) ?? 0,
        sellingPrice: n(form.sellingPrice) ?? 0,
        reorderLevel: mode === 'QUANTITY' ? n(form.reorderLevel) ?? 0 : undefined,
      };
      if (variant) {
        await api.patch(`/products/${productId}/variants/${variant.id}`, archive === undefined ? body : { isActive: !archive });
      } else {
        await api.post(`/products/${productId}/variants`, {
          ...body,
          openingStock: mode === 'QUANTITY' ? n(form.openingStock) : undefined,
        });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save the variant');
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-base font-semibold text-gray-900">{variant ? 'Edit variant' : 'Add variant'}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><MdClose className="text-xl" /></button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Name</label>
            <input value={form.name} onChange={(e) => set('name', e.target.value)} className={input} placeholder="e.g. Large / Black" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">SKU</label>
              <input value={form.sku} onChange={(e) => set('sku', e.target.value)} className={input} placeholder="Optional" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Barcode</label>
              <input value={form.barcode} onChange={(e) => set('barcode', e.target.value)} className={input} placeholder="Optional" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Cost ({symbol})</label>
              <input inputMode="decimal" value={form.costPrice} onChange={(e) => set('costPrice', e.target.value)} className={input} placeholder="0" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Price ({symbol})</label>
              <input inputMode="decimal" value={form.sellingPrice} onChange={(e) => set('sellingPrice', e.target.value)} className={input} placeholder="0" />
            </div>
            {mode === 'QUANTITY' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Low stock at</label>
                <input inputMode="numeric" value={form.reorderLevel} onChange={(e) => set('reorderLevel', e.target.value)} className={input} placeholder="0" />
              </div>
            )}
            {mode === 'QUANTITY' && !variant && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">In stock now</label>
                <input inputMode="numeric" value={form.openingStock} onChange={(e) => set('openingStock', e.target.value)} className={input} placeholder="0" />
              </div>
            )}
          </div>
          {mode === 'SERIALIZED' && <p className="text-xs text-gray-500">The price here is a default; each unit has its own asking price.</p>}

          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2.5">{error}</div>}

          <div className="flex gap-3 pt-1">
            {variant && (
              <button type="button" disabled={saving} onClick={() => { void save(variant.isActive); }} className="px-4 py-2.5 text-sm font-medium text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">
                {variant.isActive ? 'Archive' : 'Restore'}
              </button>
            )}
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="button" disabled={saving} onClick={() => { void save(); }} className="flex-1 px-4 py-2.5 text-sm font-medium bg-[#D97706] hover:bg-[#B45309] text-white rounded-lg disabled:opacity-50">
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
