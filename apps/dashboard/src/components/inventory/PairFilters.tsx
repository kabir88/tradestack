'use client';

import { useBrands } from '@/hooks/useCatalog';
import { getSchema } from '@/lib/schema';
import type { PairFilters } from '@/hooks/usePairs';

const GRADES = getSchema().condition_grades.map((g) => g.value);
const STATUSES = ['AVAILABLE', 'RESERVED', 'CONSIGNED', 'SOLD', 'RETURNED'];
const SORTS = [
  { value: '', label: 'Newest first' },
  { value: 'days_held_desc', label: 'Longest held' },
  { value: 'asking_price_desc', label: 'Price: high–low' },
  { value: 'cost_price_asc', label: 'Cost: low–high' },
];

const selectCls =
  'appearance-none border border-gray-200 rounded-lg pl-3 pr-8 py-2 text-sm bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706] cursor-pointer';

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
      <div className="relative">
        <select
          value={filters.brandId ?? ''}
          onChange={(e) => set('brandId', e.target.value)}
          className={selectCls}
        >
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
        <ChevronDown />
      </div>

      <div className="relative">
        <select
          value={filters.status ?? ''}
          onChange={(e) => set('status', e.target.value)}
          className={selectCls}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase()}</option>
          ))}
        </select>
        <ChevronDown />
      </div>

      <div className="relative">
        <select
          value={filters.conditionGrade ?? ''}
          onChange={(e) => set('conditionGrade', e.target.value)}
          className={selectCls}
        >
          <option value="">All grades</option>
          {GRADES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <ChevronDown />
      </div>

      <div className="relative">
        <select
          value={filters.sort ?? ''}
          onChange={(e) => set('sort', e.target.value)}
          className={selectCls}
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        <ChevronDown />
      </div>
    </div>
  );
}

function ChevronDown() {
  return (
    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-400">
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    </div>
  );
}
