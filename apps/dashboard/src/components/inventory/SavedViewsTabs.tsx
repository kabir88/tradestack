'use client';

import { useState, useEffect } from 'react';
import { IconX, IconBookmark } from '@tabler/icons-react';
import type { PairFilters } from '@/hooks/usePairs';

export interface SavedView {
  id: string;
  name: string;
  filters: PairFilters;
}

const STORAGE_KEY = 'kv_saved_views';
const MAX_VIEWS = 6;

const DEFAULT_VIEWS: SavedView[] = [
  { id: 'all',            name: 'All',           filters: {} },
  { id: 'available',      name: 'Available',     filters: { status: 'AVAILABLE' } },
  { id: 'needs_photos',   name: 'Needs photos',  filters: { photosNeeded: true } },
];

function loadSavedViews(): SavedView[] {
  if (typeof window === 'undefined') return DEFAULT_VIEWS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_VIEWS;
    return JSON.parse(raw) as SavedView[];
  } catch {
    return DEFAULT_VIEWS;
  }
}

function persistViews(views: SavedView[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(views));
  } catch {
    // storage full
  }
}

interface Props {
  activeId: string;
  currentFilters: PairFilters;
  hasActiveFilters: boolean;
  onSelect: (view: SavedView) => void;
}

export function SavedViewsTabs({ activeId, currentFilters, hasActiveFilters, onSelect }: Props) {
  const [views, setViews] = useState<SavedView[]>(DEFAULT_VIEWS);
  const [naming, setNaming] = useState(false);
  const [viewName, setViewName] = useState('');

  useEffect(() => { setViews(loadSavedViews()); }, []);

  function saveView() {
    const trimmed = viewName.trim();
    if (!trimmed) return;
    const newView: SavedView = {
      id: `custom_${Date.now()}`,
      name: trimmed,
      filters: { ...currentFilters, page: undefined },
    };
    const updated = [...views, newView].slice(-MAX_VIEWS);
    setViews(updated);
    persistViews(updated);
    setNaming(false);
    setViewName('');
    onSelect(newView);
  }

  function deleteView(id: string) {
    const updated = views.filter((v) => v.id !== id);
    setViews(updated);
    persistViews(updated);
    if (activeId === id) onSelect(updated[0] ?? DEFAULT_VIEWS[0]!);
  }

  const isDefault = (id: string) => DEFAULT_VIEWS.some((v) => v.id === id);
  const canSave = hasActiveFilters && views.length < MAX_VIEWS;

  return (
    <div className="flex items-center gap-1 flex-wrap">
      {views.map((view) => (
        <div
          key={view.id}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
            activeId === view.id
              ? 'bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]'
              : 'text-gray-600 hover:bg-gray-100 border border-transparent'
          }`}
          onClick={() => onSelect(view)}
        >
          <span>{view.name}</span>
          {!isDefault(view.id) && (
            <button
              onClick={(e) => { e.stopPropagation(); deleteView(view.id); }}
              className="ml-0.5 text-gray-400 hover:text-gray-700 rounded transition-colors"
              aria-label={`Delete ${view.name}`}
            >
              <IconX size={12} />
            </button>
          )}
        </div>
      ))}

      {canSave && !naming && (
        <button
          onClick={() => setNaming(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#D97706] border border-dashed border-[#FCD34D] rounded-lg hover:bg-amber-50 transition-colors"
        >
          <IconBookmark size={13} />
          Save view
        </button>
      )}

      {naming && (
        <div className="flex items-center gap-1.5">
          <input
            autoFocus
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveView();
              if (e.key === 'Escape') { setNaming(false); setViewName(''); }
            }}
            placeholder="View name…"
            className="border border-[#FCD34D] rounded-lg px-2.5 py-1 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#D97706] w-36"
          />
          <button
            onClick={saveView}
            className="px-2.5 py-1 bg-[#D97706] text-white text-xs font-medium rounded-lg hover:bg-[#B45309] transition-colors"
          >
            Save
          </button>
          <button
            onClick={() => { setNaming(false); setViewName(''); }}
            className="text-gray-400 hover:text-gray-600"
          >
            <IconX size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
