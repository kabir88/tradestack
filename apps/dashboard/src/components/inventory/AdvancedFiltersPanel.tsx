'use client';

import { useState } from 'react';
import { IconX } from '@tabler/icons-react';
import { useBrands, useModels, useSources } from '@/hooks/useCatalog';
import { getSchema } from '@/lib/schema';
import type { PairFilters } from '@/hooks/usePairs';
import { currencySymbol } from '@/lib/money';

const GRADES = getSchema().condition_grades.map((g) => g.value);
const STATUSES = ['AVAILABLE', 'RESERVED', 'CONSIGNED', 'SOLD', 'RETURNED'];

function MultiCheckbox({
  label, items, selected, onChange,
}: {
  label: string;
  items: { id: string; label: string }[];
  selected: string[];
  onChange: (v: string[]) => void;
}) {
  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const active = selected.includes(item.id);
          return (
            <button
              key={item.id}
              onClick={() => toggle(item.id)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                active
                  ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                  : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RangeInput({
  label, minVal, maxVal, onMinChange, onMaxChange, prefix,
}: {
  label: string;
  minVal: string;
  maxVal: string;
  onMinChange: (v: string) => void;
  onMaxChange: (v: string) => void;
  prefix?: string;
}) {
  const inp = 'w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]';
  return (
    <div>
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{label}</p>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          {prefix && <span className="absolute inset-y-0 left-2 flex items-center text-gray-400 text-sm">{prefix}</span>}
          <input
            type="number"
            placeholder="Min"
            value={minVal}
            onChange={(e) => onMinChange(e.target.value)}
            className={inp + (prefix ? ' pl-5' : '')}
          />
        </div>
        <span className="text-gray-400 text-sm">—</span>
        <div className="relative flex-1">
          {prefix && <span className="absolute inset-y-0 left-2 flex items-center text-gray-400 text-sm">{prefix}</span>}
          <input
            type="number"
            placeholder="Max"
            value={maxVal}
            onChange={(e) => onMaxChange(e.target.value)}
            className={inp + (prefix ? ' pl-5' : '')}
          />
        </div>
      </div>
    </div>
  );
}

interface LocalState {
  statuses: string[];
  brandId: string;
  modelId: string;
  conditionGrades: string[];
  sizeUsMin: string;
  sizeUsMax: string;
  askingPriceMin: string;
  askingPriceMax: string;
  daysHeldMin: string;
  daysHeldMax: string;
  sourceIds: string[];
}

function filtersToLocal(f: PairFilters): LocalState {
  return {
    statuses:       f.statuses ?? (f.status ? [f.status] : []),
    brandId:        f.brandId ?? '',
    modelId:        f.modelId ?? '',
    conditionGrades: f.conditionGrades ?? (f.conditionGrade ? [f.conditionGrade] : []),
    sizeUsMin:      f.sizeUsMin != null ? String(f.sizeUsMin) : '',
    sizeUsMax:      f.sizeUsMax != null ? String(f.sizeUsMax) : '',
    askingPriceMin: f.askingPriceMin != null ? String(f.askingPriceMin) : '',
    askingPriceMax: f.askingPriceMax != null ? String(f.askingPriceMax) : '',
    daysHeldMin:    f.daysHeldMin != null ? String(f.daysHeldMin) : '',
    daysHeldMax:    f.daysHeldMax != null ? String(f.daysHeldMax) : '',
    sourceIds:      f.sourceIds ?? (f.sourceId ? [f.sourceId] : []),
  };
}

function localToFilters(local: LocalState): Partial<PairFilters> {
  return {
    statuses:       local.statuses.length ? local.statuses : undefined,
    status:         undefined,
    brandId:        local.brandId || undefined,
    modelId:        local.modelId || undefined,
    conditionGrades: local.conditionGrades.length ? local.conditionGrades : undefined,
    conditionGrade:  undefined,
    sizeUsMin:      local.sizeUsMin ? Number(local.sizeUsMin) : undefined,
    sizeUsMax:      local.sizeUsMax ? Number(local.sizeUsMax) : undefined,
    askingPriceMin: local.askingPriceMin ? Number(local.askingPriceMin) : undefined,
    askingPriceMax: local.askingPriceMax ? Number(local.askingPriceMax) : undefined,
    daysHeldMin:    local.daysHeldMin ? Number(local.daysHeldMin) : undefined,
    daysHeldMax:    local.daysHeldMax ? Number(local.daysHeldMax) : undefined,
    sourceIds:      local.sourceIds.length ? local.sourceIds : undefined,
    sourceId:       undefined,
  };
}

export function countActiveAdvancedFilters(f: PairFilters): number {
  let n = 0;
  if (f.statuses?.length || f.status) n++;
  if (f.brandId || f.modelId) n++;
  if (f.conditionGrades?.length || f.conditionGrade) n++;
  if (f.sizeUsMin != null || f.sizeUsMax != null) n++;
  if (f.askingPriceMin != null || f.askingPriceMax != null) n++;
  if (f.daysHeldMin != null || f.daysHeldMax != null) n++;
  if (f.sourceIds?.length || f.sourceId) n++;
  return n;
}

interface Props {
  open: boolean;
  filters: PairFilters;
  onApply: (partial: Partial<PairFilters>) => void;
  onClear: () => void;
}

export function AdvancedFiltersPanel({ open, filters, onApply, onClear }: Props) {
  const [local, setLocal] = useState<LocalState>(() => filtersToLocal(filters));
  const { brands } = useBrands();
  const { models } = useModels(local.brandId);
  const { sources } = useSources();

  // Reset local state when panel opens
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setLocal(filtersToLocal(filters));
  }

  if (!open) return null;

  function set<K extends keyof LocalState>(key: K, val: LocalState[K]) {
    setLocal((prev) => ({ ...prev, [key]: val }));
  }

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 mb-4 space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <MultiCheckbox
          label="Status"
          items={STATUSES.map((s) => ({ id: s, label: s.charAt(0) + s.slice(1).toLowerCase() }))}
          selected={local.statuses}
          onChange={(v) => set('statuses', v)}
        />

        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Brand</p>
          <select
            value={local.brandId}
            onChange={(e) => { set('brandId', e.target.value); set('modelId', ''); }}
            className="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]"
          >
            <option value="">All brands</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          {local.brandId && (
            <>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 mt-3">Model</p>
              <select
                value={local.modelId}
                onChange={(e) => set('modelId', e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-[#D97706]"
              >
                <option value="">All models</option>
                {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </>
          )}
        </div>

        <MultiCheckbox
          label="Condition grade"
          items={GRADES.map((g) => ({ id: g, label: g }))}
          selected={local.conditionGrades}
          onChange={(v) => set('conditionGrades', v)}
        />

        <RangeInput
          label="Size (US)"
          minVal={local.sizeUsMin}
          maxVal={local.sizeUsMax}
          onMinChange={(v) => set('sizeUsMin', v)}
          onMaxChange={(v) => set('sizeUsMax', v)}
        />

        <RangeInput
          label="Asking price"
          prefix={currencySymbol()}
          minVal={local.askingPriceMin}
          maxVal={local.askingPriceMax}
          onMinChange={(v) => set('askingPriceMin', v)}
          onMaxChange={(v) => set('askingPriceMax', v)}
        />

        <RangeInput
          label="Days held"
          minVal={local.daysHeldMin}
          maxVal={local.daysHeldMax}
          onMinChange={(v) => set('daysHeldMin', v)}
          onMaxChange={(v) => set('daysHeldMax', v)}
        />

        <MultiCheckbox
          label="Source"
          items={sources.map((s) => ({ id: s.id, label: s.name }))}
          selected={local.sourceIds}
          onChange={(v) => set('sourceIds', v)}
        />
      </div>

      <div className="flex items-center gap-3 pt-2 border-t border-gray-100">
        <button
          onClick={() => onApply(localToFilters(local))}
          className="bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-5 py-2 rounded-md transition-colors"
        >
          Apply filters
        </button>
        <button
          onClick={() => {
            const cleared: LocalState = {
              statuses: [], brandId: '', modelId: '', conditionGrades: [],
              sizeUsMin: '', sizeUsMax: '', askingPriceMin: '', askingPriceMax: '',
              daysHeldMin: '', daysHeldMax: '', sourceIds: [],
            };
            setLocal(cleared);
            onClear();
          }}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
        >
          <IconX size={14} />
          Clear all
        </button>
      </div>
    </div>
  );
}
