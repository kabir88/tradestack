'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  IconArrowLeft,
  IconShield,
  IconPencil,
  IconCheck,
  IconX,
  IconCertificate,
  IconPlus,
  IconLoader2,
} from '@tabler/icons-react';
import { PhotoGallery } from './PhotoGallery';
import { PhotoUploader } from './PhotoUploader';
import { PairStatusBadge } from './PairStatusBadge';
import { useToast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import type { PairRow, PairStatus, PairPhoto } from '@/lib/types';

const STATUSES: PairStatus[] = ['AVAILABLE', 'RESERVED', 'CONSIGNED', 'SOLD', 'RETURNED'];

function scoreColor(score: number): string {
  if (score >= 95) return 'bg-[#D1FAE5] text-[#065F46]';
  if (score >= 85) return 'bg-[#A7F3D0] text-[#064E3B]';
  if (score >= 75) return 'bg-[#CCFBF1] text-[#134E4A]';
  if (score >= 65) return 'bg-[#FEF3C7] text-[#92400E]';
  if (score >= 50) return 'bg-[#FFEDD5] text-[#9A3412]';
  return 'bg-gray-100 text-gray-700';
}

function formatNGN(amount: number) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 0,
  }).format(amount);
}

function StatRow({ label, value, highlight }: { label: string; value: React.ReactNode; highlight?: boolean }) {
  return (
    <div className={`flex justify-between items-center py-2.5 border-b border-gray-100 last:border-0 ${highlight ? 'bg-transparent' : ''}`}>
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-right">{value}</span>
    </div>
  );
}

export function PairDetail({ pair: initial }: { pair: PairRow }) {
  const { success, error: toastError } = useToast();
  const [pair, setPair] = useState(initial);
  const [photos, setPhotos] = useState<PairPhoto[]>(initial.photos);
  const [showUploader, setShowUploader] = useState(false);

  const [editingPrice, setEditingPrice] = useState(false);
  const [priceInput, setPriceInput] = useState(String(pair.askingPrice));
  const [savingPrice, setSavingPrice] = useState(false);
  const [savingStatus, setSavingStatus] = useState(false);
  const [generatingCert, setGeneratingCert] = useState(false);
  const [marketPrice, setMarketPrice] = useState<number | null>(pair._computed.latestMarketPrice);

  useEffect(() => {
    if (marketPrice !== null) return;
    api.get<{ priceNgn: number } | null>(
      `/pricing/market-price?colorwayId=${pair.colorway.id}&sizeUs=${pair.sizeUs}`
    )
      .then((data) => { if (data) setMarketPrice(data.priceNgn); })
      .catch(() => {}); // silent — market price is optional
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pair.colorway.id, pair.sizeUs]);

  const brand = pair.colorway.model.brand.name;
  const model = pair.colorway.model.name;
  const unrealisedProfit = marketPrice != null ? marketPrice - pair.askingPrice : pair._computed.unrealisedProfit;

  async function savePrice() {
    const val = parseFloat(priceInput);
    if (isNaN(val) || val <= 0) return;
    setSavingPrice(true);
    try {
      const updated = await api.patch<PairRow>(`/inventory/pairs/${pair.id}`, { askingPrice: val });
      setPair(updated);
      setEditingPrice(false);
      success('Asking price updated');
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to update price');
    } finally {
      setSavingPrice(false);
    }
  }

  async function saveStatus(status: PairStatus) {
    setSavingStatus(true);
    try {
      const updated = await api.patch<PairRow>(`/inventory/pairs/${pair.id}`, { status });
      setPair(updated);
      success(`Status changed to ${status.toLowerCase()}`);
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to update status');
    } finally {
      setSavingStatus(false);
    }
  }

  function handlePhotosUploaded(newPhotos: PairPhoto[]) {
    setPhotos((prev) => [...prev, ...newPhotos]);
    setShowUploader(false);
  }

  async function generateCertificate() {
    setGeneratingCert(true);
    try {
      await api.post(`/certificates/generate/${pair.id}`, {});
      setPair((p) => ({ ...p, isAuthenticated: true }));
      success('Certificate generated — pair marked as authenticated');
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to generate certificate');
    } finally {
      setGeneratingCert(false);
    }
  }

  const gradeCls = scoreColor(pair.conditionScore);

  return (
    <div className="max-w-6xl mx-auto">
      {/* Back */}
      <div className="mb-5">
        <Link
          href="/inventory"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors"
        >
          <IconArrowLeft size={16} />
          Back to inventory
        </Link>
      </div>

      {/* Header row */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <span className="font-mono text-sm text-gray-400 bg-gray-100 px-2 py-1 rounded">
          {pair.internalRef}
        </span>
        <h1 className="text-lg font-semibold text-[#111827]">
          {brand} {model} · {pair.colorway.name}
        </h1>
        <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${gradeCls}`}>
          {pair.conditionGrade}
        </span>
        <PairStatusBadge status={pair.status} />
        {pair.isAuthenticated && (
          <span className="inline-flex items-center gap-1 text-xs text-[#D97706] bg-amber-50 px-2 py-0.5 rounded">
            <IconShield size={12} className="text-[#D97706]" />
            Authenticated
          </span>
        )}
      </div>

      {/* Two-col layout 60/40 */}
      <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr] gap-6">

        {/* Left — Photos */}
        <div className="space-y-4">
          <PhotoGallery photos={photos} />

          {showUploader ? (
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-gray-900">Add photos</p>
                <button onClick={() => setShowUploader(false)} className="text-gray-400 hover:text-gray-600">
                  <IconX size={18} />
                </button>
              </div>
              <PhotoUploader pairId={pair.id} onUploaded={handlePhotosUploaded} existingCount={photos.length} />
            </div>
          ) : (
            photos.length < 10 && (
              <button
                onClick={() => setShowUploader(true)}
                className="w-full border-2 border-dashed border-gray-300 hover:border-[#D97706] hover:bg-amber-50 rounded-xl py-3 text-sm text-gray-500 hover:text-[#D97706] transition-colors"
              >
                + Add photos ({photos.length}/10)
              </button>
            )
          )}
        </div>

        {/* Right — Cards */}
        <div className="space-y-4">

          {/* Financial card */}
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-1" style={{ borderRadius: '12px' }}>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide pt-3 pb-1">Financials</p>
            <StatRow label="Cost price" value={<span className="text-gray-700">{formatNGN(pair.costPrice)}</span>} />

            {/* Inline asking price edit */}
            <div className="flex justify-between items-center py-2.5 border-b border-gray-100">
              <span className="text-sm text-gray-500">Asking price</span>
              {editingPrice ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-sm text-gray-400">₦</span>
                  <input
                    type="number"
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    className="w-28 text-sm text-right border border-[#FCD34D] rounded-lg px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#D97706]"
                    autoFocus
                  />
                  <button onClick={() => { void savePrice(); }} disabled={savingPrice} className="text-emerald-600 hover:text-emerald-700">
                    <IconCheck size={18} />
                  </button>
                  <button onClick={() => { setEditingPrice(false); setPriceInput(String(pair.askingPrice)); }} className="text-gray-400 hover:text-gray-600">
                    <IconX size={16} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 group/price">
                  <span className="text-sm font-medium text-gray-900">{formatNGN(pair.askingPrice)}</span>
                  <button
                    onClick={() => { setEditingPrice(true); setPriceInput(String(pair.askingPrice)); }}
                    className="text-gray-300 hover:text-[#D97706] opacity-0 group-hover/price:opacity-100 transition-opacity"
                  >
                    <IconPencil size={14} />
                  </button>
                </div>
              )}
            </div>

            <StatRow
              label="Market price"
              value={<span className="text-gray-700">{marketPrice != null ? formatNGN(marketPrice) : '—'}</span>}
            />
            <StatRow
              label="Unrealised profit"
              value={
                unrealisedProfit != null ? (
                  <span className={unrealisedProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                    {unrealisedProfit >= 0 ? '+' : ''}{formatNGN(unrealisedProfit)}
                  </span>
                ) : '—'
              }
            />
            <StatRow label="Days held" value={<span className="text-gray-400">{pair.daysHeld}d</span>} />
          </div>

          {/* Details card */}
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-1" style={{ borderRadius: '12px' }}>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide pt-3 pb-1">Details</p>
            <StatRow
              label="Size"
              value={`US ${pair.sizeUs}${pair.sizeUk ? ` / UK ${pair.sizeUk}` : ''}${pair.sizeEu ? ` / EU ${pair.sizeEu}` : ''}`}
            />
            <StatRow label="Official SKU" value={<span className="font-mono text-xs">{pair.colorway.officialSku || '—'}</span>} />
            <StatRow label="Source" value={pair.source?.name ?? '—'} />
            <StatRow label="Box" value={pair.boxIncluded ? '✓ Included' : 'No box'} />
            <StatRow label="Extra laces" value={pair.extraLaces ? '✓ Yes' : 'No'} />
            {pair.conditionNotes && (
              <StatRow label="Notes" value={<span className="text-xs text-gray-600 text-right max-w-[200px]">{pair.conditionNotes}</span>} />
            )}
          </div>

          {/* Actions */}
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-4 space-y-3" style={{ borderRadius: '12px' }}>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Actions</p>

            <button
              onClick={() => { void generateCertificate(); }}
              disabled={generatingCert || pair.isAuthenticated}
              className="w-full flex items-center justify-center gap-2 border border-[#D97706] text-[#D97706] rounded-md py-2 text-sm font-medium hover:bg-amber-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {generatingCert ? <IconLoader2 size={16} className="animate-spin" /> : <IconCertificate size={16} />}
              {pair.isAuthenticated ? 'Certificate issued' : 'Generate certificate'}
            </button>

            <div className="relative">
              <select
                disabled={savingStatus}
                value={pair.status}
                onChange={(e) => { void saveStatus(e.target.value as PairStatus); }}
                className="w-full appearance-none border border-gray-200 rounded-md pl-3 pr-8 py-2 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#D97706] cursor-pointer disabled:opacity-50"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            <button
              onClick={() => setShowUploader(true)}
              className="w-full flex items-center justify-center gap-2 border border-gray-200 text-gray-600 rounded-md py-2 text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              <IconPlus size={16} />
              Add photos
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
