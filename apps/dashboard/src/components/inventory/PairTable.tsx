'use client';

import Link from 'next/link';
import Image from 'next/image';
import { MdChevronRight } from 'react-icons/md';
import { PairStatusBadge } from './PairStatusBadge';
import type { PairRow, Pagination } from '@/lib/types';

function formatNGN(amount: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(amount);
}

interface Props {
  pairs: PairRow[];
  pagination: Pagination | null;
  loading: boolean;
  error: string;
  onPageChange: (page: number) => void;
}

export function PairTable({ pairs, pagination, loading, error, onPageChange }: Props) {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4 border-b border-gray-100 last:border-0 animate-pulse">
            <div className="w-12 h-12 bg-gray-100 rounded-lg shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 bg-gray-100 rounded w-48" />
              <div className="h-3 bg-gray-100 rounded w-32" />
            </div>
            <div className="h-5 bg-gray-100 rounded-full w-20" />
            <div className="h-3.5 bg-gray-100 rounded w-24" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center text-red-700 text-sm">
        {error}
      </div>
    );
  }

  if (!pairs.length) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-14 text-center">
        <div className="w-12 h-12 bg-brand-50 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="text-2xl">👟</span>
        </div>
        <h3 className="text-gray-900 font-medium mb-1">No pairs found</h3>
        <p className="text-gray-500 text-sm">Try adjusting your filters or add a new pair</p>
      </div>
    );
  }

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {/* Table header */}
        <div className="grid grid-cols-[3fr_1fr_1fr_1fr_1fr_auto] gap-4 px-5 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium text-gray-500 uppercase tracking-wide">
          <span>Sneaker</span>
          <span>Size</span>
          <span>Grade</span>
          <span>Status</span>
          <span>Asking</span>
          <span />
        </div>

        {pairs.map((pair) => {
          const cover = pair.photos.find((p) => p.isAuthPhoto) ?? pair.photos[0];
          const brand = pair.colorway.model.brand.name;
          const model = pair.colorway.model.name;

          return (
            <Link
              key={pair.id}
              href={`/inventory/${pair.id}`}
              className="grid grid-cols-[3fr_1fr_1fr_1fr_1fr_auto] gap-4 items-center px-5 py-3.5 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors group"
            >
              <div className="flex items-center gap-3 min-w-0">
                {cover ? (
                  <Image
                    src={cover.url}
                    alt={pair.colorway.name}
                    width={48}
                    height={48}
                    className="w-12 h-12 object-cover rounded-lg border border-gray-200 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center shrink-0">
                    <span className="text-xl">👟</span>
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {brand} {model}
                  </p>
                  <p className="text-xs text-gray-500 truncate">{pair.colorway.name}</p>
                  <p className="text-xs text-gray-400 font-mono mt-0.5">{pair.internalRef}</p>
                </div>
              </div>
              <span className="text-sm text-gray-700">US {pair.sizeUs}</span>
              <span className="text-sm text-gray-700">{pair.conditionGrade}</span>
              <PairStatusBadge status={pair.status} />
              <span className="text-sm font-medium text-gray-900">{formatNGN(pair.askingPrice)}</span>
              <MdChevronRight className="text-gray-400 group-hover:text-brand-500 text-lg transition-colors" />
            </Link>
          );
        })}
      </div>

      {/* Pagination */}
      {pagination && pagination.total_pages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">
            {pagination.total} pairs · page {pagination.page} of {pagination.total_pages}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => onPageChange(pagination.page - 1)}
              disabled={pagination.page === 1}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-colors"
            >
              Previous
            </button>
            <button
              onClick={() => onPageChange(pagination.page + 1)}
              disabled={pagination.page === pagination.total_pages}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
