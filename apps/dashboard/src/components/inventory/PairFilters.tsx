'use client';

import { useBrands } from '@/hooks/useCatalog';
import type { PairFilters } from '@/hooks/usePairs';

const GRADES = ['DS', 'VNDS', '9/10', '8/10', '7/10', '6/10', '5/10'];
const STATUSES = ['AVAILABLE', 'RESERVED', 'CONSIGNED', 'SOLD', 'RETURNED'];
const SORTS = [
  { value: '', label: 'Newest first' },
  { value: 'days_held_desc', label: 'Longest held' },
  { value: 'asking_price_desc', label: 'Price: high–low' },
  { value: 'cost_price_asc', label: 'Cost: low–high' },
];

interface Props {
  filters: PairFilters;
  onChange: (f: PairFilters) => void;
}

export function PairFilters({ filters, onChange }: Props) {
  const { brands } = useBrands();

  function set(key: keyof PairFilters, val: string) {
    onChange({ ...filters, [key]: val || undefined, page: 1 });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <select
        value={filters.brandId ?? ''}
        onChange={(e) => set('brandId', e.target.value)}
        className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
      >
        <option value="">All brands</option>
        {brands.map((b) => (
          <option key={b.id} value={b.id}>{b.name}</option>
        ))}
      </select>

      <select
        value={filters.status ?? ''}
        onChange={(e) => set('status', e.target.value)}
        className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
      >
        <option value="">All statuses</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
        ))}
      </select>

      <select
        value={filters.conditionGrade ?? ''}
        onChange={(e) => set('conditionGrade', e.target.value)}
        className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
      >
        <option value="">All grades</option>
        {GRADES.map((g) => (
          <option key={g} value={g}>{g}</option>
        ))}
      </select>

      <select
        value={filters.sort ?? ''}
        onChange={(e) => set('sort', e.target.value)}
        className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
      >
        {SORTS.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>
    </div>
  );
}
