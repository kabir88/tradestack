'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MdArrowBack, MdShield, MdEdit, MdCheck, MdClose } from 'react-icons/md';
import { PhotoGallery } from './PhotoGallery';
import { PhotoUploader } from './PhotoUploader';
import { PairStatusBadge } from './PairStatusBadge';
import { useToast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import type { PairRow, PairStatus, PairPhoto } from '@/lib/types';

const STATUSES: PairStatus[] = ['AVAILABLE', 'RESERVED', 'CONSIGNED', 'SOLD', 'RETURNED'];

function formatNGN(amount: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(amount);
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between py-2.5 border-b border-gray-100 last:border-0">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-medium text-gray-900 text-right">{value}</span>
    </div>
  );
}

export function PairDetail({ pair: initial }: { pair: PairRow }) {
  const { success, error: toastError } = useToast();
  const [pair, setPair] = useState(initial);
  const [photos, setPhotos] = useState<PairPhoto[]>(initial.photos);
  const [showUploader, setShowUploader] = useState(false);

  // Inline price edit
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceInput, setPriceInput] = useState(String(pair.askingPrice));
  const [savingPrice, setSavingPrice] = useState(false);

  // Status edit
  const [savingStatus, setSavingStatus] = useState(false);

  const brand = pair.colorway.model.brand.name;
  const model = pair.colorway.model.name;
  const margin = pair.costPrice > 0
    ? (((pair.askingPrice - pair.costPrice) / pair.costPrice) * 100).toFixed(1)
    : null;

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

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-5">
        <Link href="/inventory" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800 transition-colors">
          <MdArrowBack className="text-base" />
          Back to inventory
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left — Photos */}
        <div className="space-y-4">
          <PhotoGallery photos={photos} />

          {/* Photo upload */}
          {showUploader ? (
            <div className="bg-white border border-gray-200 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-gray-900">Add photos</p>
                <button onClick={() => setShowUploader(false)} className="text-gray-400 hover:text-gray-600">
                  <MdClose className="text-lg" />
                </button>
              </div>
              <PhotoUploader pairId={pair.id} onUploaded={handlePhotosUploaded} existingCount={photos.length} />
            </div>
          ) : (
            photos.length < 10 && (
              <button
                onClick={() => setShowUploader(true)}
                className="w-full border-2 border-dashed border-gray-300 hover:border-brand-400 hover:bg-brand-50 rounded-xl py-3 text-sm text-gray-500 hover:text-brand-600 transition-colors"
              >
                + Add photos ({photos.length}/10)
              </button>
            )
          )}
        </div>

        {/* Right — Details */}
        <div className="space-y-5">
          {/* Header */}
          <div>
            <div className="flex items-start justify-between gap-3 mb-1">
              <div>
                <h2 className="text-xl font-bold text-gray-900">{brand} {model}</h2>
                <p className="text-gray-500 text-sm">{pair.colorway.name}</p>
              </div>
              <PairStatusBadge status={pair.status} />
            </div>
            <p className="text-xs font-mono text-gray-400 mt-1">{pair.internalRef}</p>
            {pair.isAuthenticated && (
              <div className="inline-flex items-center gap-1 mt-2 text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                <MdShield className="text-sm" />
                Authenticated
              </div>
            )}
          </div>

          {/* Status */}
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
            <p className="text-xs text-gray-500 mb-2">Change status</p>
            <div className="flex flex-wrap gap-2">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  disabled={savingStatus || s === pair.status}
                  onClick={() => { void saveStatus(s); }}
                  className={`px-3 py-1 text-xs font-medium rounded-full border transition-colors disabled:cursor-default ${
                    s === pair.status
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'border-gray-300 text-gray-600 hover:border-brand-400 hover:text-brand-600 disabled:opacity-40'
                  }`}
                >
                  {s.charAt(0) + s.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Specs */}
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-1">
            <InfoRow label="Size (US)" value={`US ${pair.sizeUs}`} />
            {pair.sizeUk && <InfoRow label="Size (UK)" value={`UK ${pair.sizeUk}`} />}
            {pair.sizeEu && <InfoRow label="Size (EU)" value={`EU ${pair.sizeEu}`} />}
            <InfoRow label="Condition" value={`${pair.conditionGrade} · ${pair.conditionScore}/100`} />
            <InfoRow label="Box" value={pair.boxIncluded ? 'Included' : 'No box'} />
            <InfoRow label="Extra laces" value={pair.extraLaces ? 'Yes' : 'No'} />
            {pair.conditionNotes && <InfoRow label="Notes" value={pair.conditionNotes} />}
            <InfoRow label="Source" value={pair.source?.name ?? '—'} />
            <InfoRow label="Acquired" value={new Date(pair.acquiredAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} />
            <InfoRow label="Days held" value={`${pair.daysHeld}d`} />
          </div>

          {/* Pricing */}
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-1">
            <InfoRow label="Cost price" value={<span className="text-gray-700">{formatNGN(pair.costPrice)}</span>} />

            {/* Inline asking price edit */}
            <div className="flex justify-between py-2.5 border-b border-gray-100">
              <span className="text-sm text-gray-500">Asking price</span>
              {editingPrice ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-sm text-gray-400">₦</span>
                  <input
                    type="number"
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    className="w-28 text-sm text-right border border-brand-300 rounded-lg px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    autoFocus
                  />
                  <button onClick={() => { void savePrice(); }} disabled={savingPrice} className="text-emerald-600 hover:text-emerald-700">
                    <MdCheck className="text-lg" />
                  </button>
                  <button onClick={() => { setEditingPrice(false); setPriceInput(String(pair.askingPrice)); }} className="text-gray-400 hover:text-gray-600">
                    <MdClose className="text-base" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-medium text-gray-900">{formatNGN(pair.askingPrice)}</span>
                  <button onClick={() => { setEditingPrice(true); setPriceInput(String(pair.askingPrice)); }} className="text-gray-400 hover:text-brand-500">
                    <MdEdit className="text-sm" />
                  </button>
                </div>
              )}
            </div>

            {margin !== null && (
              <InfoRow
                label="Gross margin"
                value={
                  <span className={parseFloat(margin) >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                    {margin}% ({formatNGN(pair.askingPrice - pair.costPrice)})
                  </span>
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
