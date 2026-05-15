'use client';

import type { PairRow, Pagination } from '@/lib/types';

function formatNGN(n: number) {
  if (n >= 1_000_000) return `₦${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `₦${(n / 1_000).toFixed(0)}K`;
  return `₦${n}`;
}

interface Props {
  pairs: PairRow[];
  pagination: Pagination | null;
  loading: boolean;
}

export function InventorySummaryBar({ pairs, pagination, loading }: Props) {
  if (loading || !pagination) {
    return (
      <div className="flex items-center gap-4 px-4 py-2.5 bg-white border border-gray-200 rounded-xl mb-3 animate-pulse">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-4 bg-gray-100 rounded w-20" />
        ))}
      </div>
    );
  }

  const totalValue    = pairs.reduce((s, p) => s + p.askingPrice, 0);
  const avgAsking     = pairs.length ? Math.round(totalValue / pairs.length) : 0;
  const available     = pairs.filter((p) => p.status === 'AVAILABLE').length;
  const reserved      = pairs.filter((p) => p.status === 'RESERVED').length;
  const sold          = pairs.filter((p) => p.status === 'SOLD').length;

  const items = [
    { label: `${pagination.total} pair${pagination.total !== 1 ? 's' : ''}`, highlight: true },
    { label: `Total: ${formatNGN(totalValue)}` },
    { label: `Avg: ${formatNGN(avgAsking)}` },
    available > 0 ? { label: `${available} available`, green: true } : null,
    reserved > 0  ? { label: `${reserved} reserved`, amber: true } : null,
    sold > 0      ? { label: `${sold} sold` } : null,
  ].filter(Boolean) as { label: string; highlight?: boolean; green?: boolean; amber?: boolean }[];

  return (
    <div className="flex items-center gap-3 px-4 py-2.5 bg-white border border-gray-200 rounded-xl mb-3 flex-wrap">
      {items.map((item, i) => (
        <span
          key={i}
          className={`text-xs font-medium ${
            item.highlight ? 'text-[#111827]' :
            item.green ? 'text-emerald-600' :
            item.amber ? 'text-[#92400E]' :
            'text-gray-500'
          }`}
        >
          {i > 0 && <span className="mr-3 text-gray-200">·</span>}
          {item.label}
        </span>
      ))}
    </div>
  );
}
