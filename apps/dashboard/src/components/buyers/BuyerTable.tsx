'use client';

import { IconChevronRight, IconBrandWhatsapp } from '@tabler/icons-react';
import type { BuyerRow } from '@/lib/types';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const TIER_CONFIG: Record<string, { label: string; cls: string }> = {
  REGULAR:   { label: 'Regular',   cls: 'bg-gray-100 text-gray-600' },
  WHOLESALE: { label: 'Wholesale', cls: 'bg-blue-50 text-blue-700' },
  VIP:       { label: 'VIP',       cls: 'bg-[#FEF3C7] text-[#92400E]' },
};

interface Props {
  buyers: BuyerRow[];
  loading: boolean;
  error: string;
  onRowClick: (buyer: BuyerRow) => void;
}

export function BuyerTable({ buyers, loading, error, onRowClick }: Props) {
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
            <div className="h-5 bg-gray-100 rounded w-16" />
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
        <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7 text-gray-400"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        </div>
        <h3 className="text-gray-900 font-medium mb-1">No buyers yet</h3>
        <p className="text-gray-500 text-sm">Buyers who order via your portal appear here, or add one manually</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="hidden md:grid grid-cols-[3fr_90px_120px_140px_140px_100px_32px] gap-4 px-5 py-3 bg-gray-50 border-b border-gray-200 text-xs font-medium text-gray-500 uppercase tracking-wide">
        <span>Buyer</span>
        <span>Tier</span>
        <span>City</span>
        <span>Total spent</span>
        <span>Balance</span>
        <span>Last order</span>
        <span />
      </div>

      {buyers.map((buyer) => {
        const tier = TIER_CONFIG[buyer.tier] ?? TIER_CONFIG['REGULAR']!;
        const initials = buyer.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

        return (
          <button
            key={buyer.id}
            onClick={() => onRowClick(buyer)}
            className="w-full text-left flex md:grid md:grid-cols-[3fr_90px_120px_140px_140px_100px_32px] gap-4 items-center px-5 py-3.5 border-b border-gray-100 last:border-0 hover:bg-[#FFFBEB] transition-colors group"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1 md:flex-none">
              <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-[#92400E]">{initials}</span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{buyer.name}</p>
                <div className="flex items-center gap-1 text-xs text-emerald-600 font-mono">
                  <IconBrandWhatsapp size={12} />
                  {buyer.whatsappNumber}
                </div>
              </div>
            </div>

            <span className={`hidden md:inline-flex items-center rounded px-2 py-0.5 text-xs font-medium w-fit ${tier.cls}`}>
              {tier.label}
            </span>

            <span className="hidden md:block text-sm text-gray-600">{buyer.city ?? '—'}</span>

            <span className="hidden md:block text-sm font-medium text-gray-900">
              {formatNGN(buyer.totalPurchases)}
            </span>

            <span className={`hidden md:block text-sm font-medium ${buyer.currentBalance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
              {buyer.currentBalance > 0 ? formatNGN(buyer.currentBalance) : '₦0'}
            </span>

            <span className="hidden md:block text-xs text-gray-400">
              {formatDate(buyer.createdAt)}
            </span>

            <IconChevronRight size={16} className="shrink-0 text-gray-300 group-hover:text-[#D97706] transition-colors" />
          </button>
        );
      })}
    </div>
  );
}
