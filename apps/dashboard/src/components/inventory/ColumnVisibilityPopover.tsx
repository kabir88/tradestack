'use client';

import { useRef, useEffect } from 'react';
import { IconColumns } from '@tabler/icons-react';

export type ColumnKey = 'size' | 'grade' | 'status' | 'asking' | 'market' | 'profit' | 'days_held' | 'source' | 'cost';

export const ALL_COLUMNS: { key: ColumnKey; label: string; toggleable: boolean }[] = [
  { key: 'size',      label: 'Size',       toggleable: true  },
  { key: 'grade',     label: 'Grade',      toggleable: true  },
  { key: 'status',    label: 'Status',     toggleable: true  },
  { key: 'asking',    label: 'Asking',     toggleable: true  },
  { key: 'market',    label: 'Market',     toggleable: true  },
  { key: 'profit',    label: 'Profit',     toggleable: true  },
  { key: 'days_held', label: 'Days held',  toggleable: true  },
  { key: 'source',    label: 'Source',     toggleable: true  },
  { key: 'cost',      label: 'Cost price', toggleable: true  },
];

const STORAGE_KEY = 'kv_visible_columns';
const DEFAULT_VISIBLE: ColumnKey[] = ['size', 'grade', 'status', 'asking', 'market', 'profit'];

export function loadVisibleColumns(): ColumnKey[] {
  if (typeof window === 'undefined') return DEFAULT_VISIBLE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_VISIBLE;
    return JSON.parse(raw) as ColumnKey[];
  } catch {
    return DEFAULT_VISIBLE;
  }
}

export function saveVisibleColumns(cols: ColumnKey[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cols)); } catch { /* ignore */ }
}

interface Props {
  open: boolean;
  onToggle: () => void;
  visible: ColumnKey[];
  onChange: (cols: ColumnKey[]) => void;
}

export function ColumnVisibilityPopover({ open, onToggle, visible, onChange }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onToggle();
    }
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open, onToggle]);

  function toggle(key: ColumnKey) {
    const next = visible.includes(key) ? visible.filter((k) => k !== key) : [...visible, key];
    onChange(next);
    saveVisibleColumns(next);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={onToggle}
        className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
      >
        <IconColumns size={15} />
        Columns
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 z-30 bg-white border border-gray-200 rounded-xl shadow-lg p-3 w-44">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2 px-1">Columns</p>
          <div className="space-y-0.5">
            <div className="flex items-center justify-between px-2 py-1.5 rounded-lg bg-gray-50">
              <span className="text-sm text-gray-700">Sneaker</span>
              <span className="text-xs text-gray-400">always on</span>
            </div>
            {ALL_COLUMNS.map((col) => (
              <button
                key={col.key}
                onClick={() => toggle(col.key)}
                className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <span className="text-sm text-gray-700">{col.label}</span>
                <div className={`w-8 h-4 rounded-full transition-colors ${visible.includes(col.key) ? 'bg-[#D97706]' : 'bg-gray-200'}`}>
                  <div className={`w-3 h-3 bg-white rounded-full mt-0.5 transition-transform ${visible.includes(col.key) ? 'translate-x-4' : 'translate-x-0.5'}`} />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
