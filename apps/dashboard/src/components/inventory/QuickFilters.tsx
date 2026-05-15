'use client';

import type { PairFilters } from '@/hooks/usePairs';

export type QuickFilterKey = 'all' | 'available' | 'reserved' | 'sold' | 'photos_needed' | 'long_held';

const PILLS: { key: QuickFilterKey; label: string }[] = [
  { key: 'all',           label: 'All' },
  { key: 'available',     label: 'Available' },
  { key: 'reserved',      label: 'Reserved' },
  { key: 'sold',          label: 'Sold' },
  { key: 'photos_needed', label: 'Photos needed' },
  { key: 'long_held',     label: '30+ days held' },
];

function quickFilterToParams(key: QuickFilterKey): Partial<PairFilters> {
  switch (key) {
    case 'available':     return { status: 'AVAILABLE',  statuses: undefined };
    case 'reserved':      return { status: 'RESERVED',   statuses: undefined };
    case 'sold':          return { status: 'SOLD',       statuses: undefined };
    case 'photos_needed': return { photosNeeded: true,   status: undefined, statuses: undefined };
    case 'long_held':     return { daysHeldMin: 30,      status: undefined, statuses: undefined };
    default:              return { status: undefined, statuses: undefined, photosNeeded: undefined, daysHeldMin: undefined };
  }
}

interface Props {
  active: QuickFilterKey;
  onChange: (key: QuickFilterKey, params: Partial<PairFilters>) => void;
}

export function QuickFilters({ active, onChange }: Props) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {PILLS.map((p) => {
        const isActive = active === p.key;
        return (
          <button
            key={p.key}
            onClick={() => onChange(p.key, quickFilterToParams(p.key))}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              isActive
                ? 'bg-[#D97706] text-white'
                : 'border border-gray-200 text-gray-600 hover:border-[#D97706] hover:text-[#D97706] bg-white'
            }`}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}
