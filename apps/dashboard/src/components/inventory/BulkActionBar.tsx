'use client';

import { useState } from 'react';
import { IconX, IconDownload, IconLoader2 } from '@tabler/icons-react';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/components/Toast';
import { getSchema } from '@/lib/schema';
import type { PairRow } from '@/lib/types';
import { currencyCode, currencySymbol } from '@/lib/money';

const STATUSES = ['AVAILABLE', 'RESERVED', 'CONSIGNED', 'SOLD', 'RETURNED'];

interface Props {
  selectedIds: string[];
  allPairs: PairRow[];
  onDeselect: () => void;
  onUpdated: () => void;
}

export function BulkActionBar({ selectedIds, allPairs, onDeselect, onUpdated }: Props) {
  const { success, error: toastError } = useToast();
  const schema = getSchema();
  const [saving, setSaving] = useState(false);
  const [priceModal, setPriceModal] = useState(false);
  const [priceInput, setPriceInput] = useState('');

  const count = selectedIds.length;
  if (!count) return null;

  const itemLabel = count !== 1 ? schema.item_name_plural.toLowerCase() : schema.item_name.toLowerCase();

  async function applyPatch(patch: Record<string, unknown>) {
    setSaving(true);
    try {
      await api.patch('/inventory/pairs/bulk', { pairIds: selectedIds, patch });
      success(`Updated ${count} ${itemLabel}`);
      onDeselect();
      onUpdated();
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Bulk update failed');
    } finally {
      setSaving(false);
    }
  }

  function exportCSV() {
    const selected = allPairs.filter((p) => selectedIds.includes(p.id));
    const header = ['Ref', 'Brand', 'Model', schema.variant_name, 'Size US', 'Grade', 'Status', `Asking (${currencyCode()})`, `Cost (${currencyCode()})`, 'Days held', 'Source'];
    const rows = selected.map((p) => [
      p.internalRef,
      p.colorway.model.brand.name,
      p.colorway.model.name,
      p.colorway.name,
      p.sizeUs,
      p.conditionGrade,
      p.status,
      p.askingPrice,
      p.costPrice,
      p.daysHeld,
      p.source?.name ?? '',
    ]);
    const csv = [header, ...rows].map((r) => r.map(String).map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pairs_export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="flex items-center gap-3 px-4 py-2.5 bg-[#FEF3C7] border border-[#FCD34D] rounded-xl mb-3 flex-wrap">
        <span className="text-sm font-semibold text-[#92400E]">{count} {itemLabel} selected</span>

        <div className="flex items-center gap-2 flex-wrap flex-1">
          <button
            onClick={() => { setPriceModal(true); setPriceInput(''); }}
            disabled={saving}
            className="px-3 py-1.5 text-xs font-medium text-[#92400E] border border-[#FCD34D] rounded-md hover:bg-amber-100 transition-colors disabled:opacity-50"
          >
            Update asking price
          </button>

          <div className="relative">
            <select
              disabled={saving}
              defaultValue=""
              onChange={(e) => { if (e.target.value) void applyPatch({ status: e.target.value }); e.target.value = ''; }}
              className="appearance-none pl-3 pr-7 py-1.5 text-xs font-medium text-[#92400E] border border-[#FCD34D] rounded-md bg-transparent hover:bg-amber-100 transition-colors cursor-pointer disabled:opacity-50"
            >
              <option value="" disabled>Change status</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
              ))}
            </select>
          </div>

          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#92400E] border border-[#FCD34D] rounded-md hover:bg-amber-100 transition-colors"
          >
            <IconDownload size={13} />
            Export CSV
          </button>
        </div>

        <button
          onClick={onDeselect}
          className="text-[#92400E] hover:text-[#78350F] transition-colors ml-auto"
          aria-label="Deselect all"
        >
          <IconX size={16} />
        </button>
      </div>

      {priceModal && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6">
            <h3 className="text-sm font-semibold text-gray-900 mb-1">Update asking price</h3>
            <p className="text-xs text-gray-400 mb-4">Applies to {count} selected {itemLabel}</p>
            <div className="relative mb-4">
              <span className="absolute inset-y-0 left-3 flex items-center text-gray-400 text-sm">{currencySymbol()}</span>
              <input
                autoFocus
                type="number"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && priceInput) void applyPatch({ askingPrice: Number(priceInput) }); }}
                className="w-full border border-gray-200 rounded-lg pl-7 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]"
                placeholder="0"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setPriceModal(false)}
                className="flex-1 border border-gray-200 text-gray-600 text-sm font-medium py-2 rounded-md hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => { void applyPatch({ askingPrice: Number(priceInput) }); setPriceModal(false); }}
                disabled={!priceInput || saving}
                className="flex-1 flex items-center justify-center gap-2 bg-[#D97706] text-white text-sm font-medium py-2 rounded-md hover:bg-[#B45309] transition-colors disabled:opacity-50"
              >
                {saving && <IconLoader2 size={14} className="animate-spin" />}
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
