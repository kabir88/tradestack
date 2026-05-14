'use client';

import { MdWhatsapp } from 'react-icons/md';
import type { BuyerRow } from '@/lib/types';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}

const TIER_CONFIG: Record<string, { label: string; cls: string }> = {
  REGULAR:   { label: 'Regular',   cls: 'bg-gray-100 text-gray-600 ring-gray-200' },
  WHOLESALE: { label: 'Wholesale', cls: 'bg-blue-50 text-blue-700 ring-blue-200' },
  VIP:       { label: 'VIP',       cls: 'bg-purple-50 text-purple-700 ring-purple-200' },
};

interface Props {
  buyers: BuyerRow[];
  loading: boolean;
  error: string;
}

export function BuyerTable({ buyers, loading, error }: Props) {
  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4 border-b border-gray-100 last:border-0 animate-pulse">
            <div className="w-9 h-9 bg-gray-100 rounded-full shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 bg-gray-100 rounded w-40" />
              <div className="h-3 bg-gray-100 rounded w-28" />
            </div>
            <div className="h-5 bg-gray-100 rounded-full w-16" />
            <div className="h-3.5 bg-gray-100 rounded w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center text-red-700 text-sm">{error}</div>
    );
  }

  if (!buyers.length) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-14 text-center">
        <p className="text-4xl mb-3">👥</p>
        <h3 className="text-gray-900 font-medium mb-1">No buyers yet</h3>
        <p className="text-gray-500 text-sm">Buyers who order via your portal appear here, or add one manually</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* Header */}
      <div className="grid grid-cols-[3fr_1fr_1fr_1fr_1fr] gap-4 px-5 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium text-gray-500 uppercase tracking-wide">
        <span>Buyer</span>
        <span>Tier</span>
        <span>City</span>
        <span>Total spent</span>
        <span>Balance</span>
      </div>

      {buyers.map((buyer) => {
        const tier = TIER_CONFIG[buyer.tier] ?? TIER_CONFIG['REGULAR']!;
        const initials = buyer.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

        return (
          <div
            key={buyer.id}
            className="grid grid-cols-[3fr_1fr_1fr_1fr_1fr] gap-4 items-center px-5 py-3.5 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-brand-100 flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-brand-700">{initials}</span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{buyer.name}</p>
                <a
                  href={`https://wa.me/${buyer.whatsappNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-mono"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MdWhatsapp className="text-sm" />
                  {buyer.whatsappNumber}
                </a>
              </div>
            </div>

            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset w-fit ${tier.cls}`}>
              {tier.label}
            </span>

            <span className="text-sm text-gray-600">{buyer.city ?? '—'}</span>
            <span className="text-sm font-medium text-gray-900">{formatNGN(buyer.totalPurchases)}</span>
            <span className={`text-sm font-medium ${buyer.currentBalance > 0 ? 'text-red-600' : 'text-gray-500'}`}>
              {buyer.currentBalance > 0 ? formatNGN(buyer.currentBalance) : '—'}
            </span>
          </div>
        );
      })}
    </div>
  );
}
