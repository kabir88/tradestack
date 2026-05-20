'use client';

import { useMemo, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  IconChevronRight, IconChevronUp, IconChevronDown,
  IconSelector, IconChevronLeft,
} from '@tabler/icons-react';
import { PairStatusBadge } from './PairStatusBadge';
import type { PairRow, Pagination } from '@/lib/types';
import type { ColumnKey } from './ColumnVisibilityPopover';
import { getSchema } from '@/lib/schema';

export type GroupByKey = 'none' | 'brand' | 'model' | 'status' | 'colorway';

function formatNGN(amount: number) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency', currency: 'NGN', maximumFractionDigits: 0,
  }).format(amount);
}

function scoreColor(score: number): string {
  if (score >= 95) return 'bg-[#D1FAE5] text-[#065F46]';
  if (score >= 85) return 'bg-[#A7F3D0] text-[#064E3B]';
  if (score >= 75) return 'bg-[#CCFBF1] text-[#134E4A]';
  if (score >= 65) return 'bg-[#FEF3C7] text-[#92400E]';
  if (score >= 50) return 'bg-[#FFEDD5] text-[#9A3412]';
  return 'bg-gray-100 text-gray-600';
}

const SORTABLE_COLUMNS: Record<string, string> = {
  size:      'sizeUs',
  asking:    'askingPrice',
  market:    '',
  profit:    '',
  days_held: 'daysHeld',
  cost:      'costPrice',
};

function SortIcon({ col, currentSort }: { col: string; currentSort: string }) {
  const base = SORTABLE_COLUMNS[col];
  if (!base) return null;
  const isAsc  = currentSort === `${base}_asc`;
  const isDesc = currentSort === `${base}_desc`;
  if (isAsc)  return <IconChevronUp size={12} className="text-[#D97706]" />;
  if (isDesc) return <IconChevronDown size={12} className="text-[#D97706]" />;
  return <IconSelector size={12} className="text-gray-300" />;
}

interface Props {
  pairs: PairRow[];
  pagination: Pagination | null;
  loading: boolean;
  error: string;
  sort: string;
  onSort: (col: string) => void;
  visibleColumns: ColumnKey[];
  groupBy: GroupByKey;
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onPageChange: (page: number) => void;
  onPerPageChange: (n: number) => void;
  perPage: number;
  searchTerm?: string;
}

function highlight(text: string, term: string) {
  if (!term) return text;
  const idx = text.toLowerCase().indexOf(term.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-amber-100 text-[#92400E] rounded px-0.5">{text.slice(idx, idx + term.length)}</mark>
      {text.slice(idx + term.length)}
    </>
  );
}

function PairRow({
  pair, visible, isSelected, onToggle, searchTerm,
}: {
  pair: PairRow;
  visible: ColumnKey[];
  isSelected: boolean;
  onToggle: () => void;
  searchTerm?: string;
}) {
  const cover  = pair.photos.find((p) => p.isAuthPhoto) ?? pair.photos[0];
  const isCustom = pair.colorway.model.brand.slug?.startsWith('custom-') ?? false;
  const displayName = isCustom
    ? pair.colorway.name
    : `${pair.colorway.model.brand.name} ${pair.colorway.model.name}`;
  const displaySub = isCustom ? '' : pair.colorway.name;
  const market = pair._computed.latestMarketPrice;
  const profit = pair._computed.unrealisedProfit;
  const gradeCls = scoreColor(pair.conditionScore);

  return (
    <div
      className={`group flex md:grid items-center gap-3 px-4 py-3 border-b border-gray-100 last:border-0 transition-colors ${
        isSelected ? 'bg-[#FFFBEB]' : 'hover:bg-[#FFFBEB]'
      }`}
      style={{ gridTemplateColumns: buildGridCols(visible) }}
    >
      {/* Checkbox */}
      <div className="shrink-0 w-8 flex items-center justify-center">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggle}
          onClick={(e) => e.stopPropagation()}
          className="w-3.5 h-3.5 accent-[#D97706] cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
          style={{ opacity: isSelected ? 1 : undefined }}
        />
      </div>

      {/* Sneaker — always visible */}
      <Link
        href={`/inventory/${pair.id}`}
        className="flex items-center gap-3 min-w-0 flex-1 md:flex-none"
        onClick={(e) => e.stopPropagation()}
      >
        {cover ? (
          <Image
            src={cover.url}
            alt={pair.colorway.name}
            width={40} height={40}
            className="w-10 h-10 object-cover rounded-lg border border-gray-200 shrink-0"
          />
        ) : (
          <div className="w-10 h-10 bg-amber-50 rounded-lg flex items-center justify-center shrink-0 border border-amber-100">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5 text-amber-400"><path d="M4 18h12a4 4 0 0 0 4-4v-1a4 4 0 0 0-4-4H8l-4 5v4z"/><path d="M8 9V7a3 3 0 0 1 6 0v2"/></svg>
          </div>
        )}
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">
            {searchTerm ? highlight(displayName, searchTerm) : displayName}
          </p>
          {displaySub && (
            <p className="text-xs text-gray-500 truncate">
              {searchTerm ? highlight(displaySub, searchTerm) : displaySub}
            </p>
          )}
          <p className="text-xs text-gray-400 font-mono mt-0.5">
            {searchTerm ? highlight(pair.internalRef, searchTerm) : pair.internalRef}
          </p>
        </div>
      </Link>

      {visible.includes('size') && (
        <span className="hidden md:block text-sm text-gray-700">US {pair.sizeUs}</span>
      )}
      {visible.includes('grade') && (
        <span className="hidden md:block">
          <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${gradeCls}`}>
            {pair.conditionGrade}
          </span>
        </span>
      )}
      {visible.includes('status') && (
        <span className="hidden md:block"><PairStatusBadge status={pair.status} /></span>
      )}
      {visible.includes('asking') && (
        <span className="hidden md:block text-sm font-medium text-gray-900">{formatNGN(pair.askingPrice)}</span>
      )}
      {visible.includes('market') && (
        <span className="hidden md:block text-sm text-gray-500">
          {market != null ? formatNGN(market) : '—'}
        </span>
      )}
      {visible.includes('profit') && (
        <span className={`hidden md:block text-sm font-medium ${
          profit == null ? 'text-gray-400' : profit >= 0 ? 'text-emerald-600' : 'text-red-600'
        }`}>
          {profit == null ? '—' : (profit >= 0 ? '+' : '') + formatNGN(profit)}
        </span>
      )}
      {visible.includes('days_held') && (
        <span className="hidden md:block text-sm text-gray-500">{pair.daysHeld}d</span>
      )}
      {visible.includes('source') && (
        <span className="hidden md:block text-xs text-gray-400 truncate">{pair.source?.name ?? '—'}</span>
      )}
      {visible.includes('cost') && (
        <span className="hidden md:block text-sm text-gray-500">{formatNGN(pair.costPrice)}</span>
      )}

      <Link href={`/inventory/${pair.id}`} className="shrink-0 hidden md:block">
        <IconChevronRight size={16} className="text-gray-300 group-hover:text-[#D97706] transition-colors" />
      </Link>
    </div>
  );
}

function buildGridCols(visible: ColumnKey[]): string {
  const parts = ['32px', '3fr'];
  if (visible.includes('size'))      parts.push('72px');
  if (visible.includes('grade'))     parts.push('80px');
  if (visible.includes('status'))    parts.push('100px');
  if (visible.includes('asking'))    parts.push('110px');
  if (visible.includes('market'))    parts.push('110px');
  if (visible.includes('profit'))    parts.push('100px');
  if (visible.includes('days_held')) parts.push('72px');
  if (visible.includes('source'))    parts.push('90px');
  if (visible.includes('cost'))      parts.push('100px');
  parts.push('28px');
  return parts.join(' ');
}

function GroupSection({
  title, pairs, value, visible, selectedIds, onToggleId, onToggleGroup, searchTerm, itemNamePlural,
}: {
  title: string;
  pairs: PairRow[];
  value: number;
  visible: ColumnKey[];
  selectedIds: string[];
  onToggleId: (id: string) => void;
  onToggleGroup: (ids: string[]) => void;
  searchTerm?: string;
  itemNamePlural: string;
}) {
  const allSelected = pairs.every((p) => selectedIds.includes(p.id));
  const fmt = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });

  return (
    <div className="mb-2">
      <div className="flex items-center gap-3 px-4 py-2 bg-gray-50 border-b border-gray-200">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={() => onToggleGroup(pairs.map((p) => p.id))}
          className="w-3.5 h-3.5 accent-[#D97706]"
        />
        <span className="text-sm font-semibold text-gray-700">{title}</span>
        <span className="text-xs text-gray-400">{pairs.length} {itemNamePlural.toLowerCase()}</span>
        <span className="text-xs text-gray-400 ml-auto">{fmt.format(value)}</span>
      </div>
      {pairs.map((pair) => (
        <PairRow
          key={pair.id}
          pair={pair}
          visible={visible}
          isSelected={selectedIds.includes(pair.id)}
          onToggle={() => onToggleId(pair.id)}
          searchTerm={searchTerm}
        />
      ))}
    </div>
  );
}

export function PairTable({
  pairs, pagination, loading, error, sort, onSort, visibleColumns, groupBy,
  selectedIds, onSelectIds, onPageChange, onPerPageChange, perPage, searchTerm,
}: Props) {
  const schema = getSchema();
  const itemName = schema.item_name;
  const itemNamePlural = schema.item_name_plural;

  const allSelected = pairs.length > 0 && pairs.every((p) => selectedIds.includes(p.id));
  const someSelected = selectedIds.length > 0;

  const toggleAll = useCallback(() => {
    if (allSelected) onSelectIds([]);
    else onSelectIds(pairs.map((p) => p.id));
  }, [allSelected, pairs, onSelectIds]);

  const toggleId = useCallback((id: string) => {
    onSelectIds(
      selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]
    );
  }, [selectedIds, onSelectIds]);

  const toggleGroup = useCallback((ids: string[]) => {
    const allIn = ids.every((id) => selectedIds.includes(id));
    if (allIn) onSelectIds(selectedIds.filter((id) => !ids.includes(id)));
    else onSelectIds([...new Set([...selectedIds, ...ids])]);
  }, [selectedIds, onSelectIds]);

  function handleSortClick(colKey: ColumnKey | 'sneaker') {
    const base = colKey === 'sneaker' ? '' : SORTABLE_COLUMNS[colKey as ColumnKey];
    if (!base) return;
    const currentAsc  = sort === `${base}_asc`;
    const currentDesc = sort === `${base}_desc`;
    if (!currentAsc && !currentDesc) onSort(`${base}_desc`);
    else if (currentDesc) onSort(`${base}_asc`);
    else onSort('');
  }

  // Grouping
  const grouped = useMemo((): Map<string, { pairs: PairRow[]; value: number }> | null => {
    if (groupBy === 'none') return null;
    const map = new Map<string, { pairs: PairRow[]; value: number }>();
    for (const p of pairs) {
      const key =
        groupBy === 'brand'    ? p.colorway.model.brand.name :
        groupBy === 'model'    ? p.colorway.model.name :
        groupBy === 'status'   ? p.status :
        groupBy === 'colorway' ? p.colorway.name :
        'Unknown';
      const entry = map.get(key) ?? { pairs: [], value: 0 };
      entry.pairs.push(p);
      entry.value += p.askingPrice;
      map.set(key, entry);
    }
    return map;
  }, [pairs, groupBy]);

  const gridCols = buildGridCols(visibleColumns);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5 border-b border-gray-100 last:border-0 animate-pulse">
            <div className="w-8 h-3.5 bg-gray-100 rounded shrink-0" />
            <div className="w-10 h-10 bg-gray-100 rounded-lg shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3 bg-gray-100 rounded w-48" />
              <div className="h-2.5 bg-gray-100 rounded w-32" />
            </div>
            {Array.from({ length: 4 }).map((_, j) => (
              <div key={j} className="h-4 bg-gray-100 rounded w-16 hidden md:block" />
            ))}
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

  if (!pairs.length) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
        <div className="w-14 h-14 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7 text-amber-400"><path d="M4 18h12a4 4 0 0 0 4-4v-1a4 4 0 0 0-4-4H8l-4 5v4z"/><path d="M8 9V7a3 3 0 0 1 6 0v2"/></svg>
        </div>
        <h3 className="text-gray-900 font-medium mb-1">
          {searchTerm ? `No ${itemNamePlural.toLowerCase()} found for "${searchTerm}"` : `No ${itemNamePlural.toLowerCase()} found`}
        </h3>
        <p className="text-gray-500 text-sm mb-5">Try adjusting your filters or add your first {itemName.toLowerCase()}</p>
        {searchTerm && (
          <p className="text-xs text-gray-400">Try a different search term or clear filters</p>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        {/* Header */}
        <div
          className="hidden md:grid items-center gap-3 px-4 py-2.5 bg-gray-50 border-b border-gray-200 text-xs font-medium text-gray-500 uppercase tracking-wide"
          style={{ gridTemplateColumns: gridCols }}
        >
          <div className="flex items-center justify-center">
            <input
              type="checkbox"
              checked={allSelected}
              ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected; }}
              onChange={toggleAll}
              className="w-3.5 h-3.5 accent-[#D97706] cursor-pointer"
            />
          </div>
          <button className="flex items-center gap-1 text-left" onClick={() => handleSortClick('sneaker')}>
            {itemName}
          </button>
          {visibleColumns.includes('size')      && <button className="flex items-center gap-1 text-left" onClick={() => handleSortClick('size')}>Size <SortIcon col="size" currentSort={sort} /></button>}
          {visibleColumns.includes('grade')     && <span>Grade</span>}
          {visibleColumns.includes('status')    && <span>Status</span>}
          {visibleColumns.includes('asking')    && <button className="flex items-center gap-1 text-left" onClick={() => handleSortClick('asking')}>Asking <SortIcon col="asking" currentSort={sort} /></button>}
          {visibleColumns.includes('market')    && <span>Market</span>}
          {visibleColumns.includes('profit')    && <span>Profit</span>}
          {visibleColumns.includes('days_held') && <button className="flex items-center gap-1 text-left" onClick={() => handleSortClick('days_held')}>Days <SortIcon col="days_held" currentSort={sort} /></button>}
          {visibleColumns.includes('source')    && <span>Source</span>}
          {visibleColumns.includes('cost')      && <button className="flex items-center gap-1 text-left" onClick={() => handleSortClick('cost')}>Cost <SortIcon col="cost" currentSort={sort} /></button>}
          <span />
        </div>

        {/* Rows */}
        {grouped ? (
          [...grouped.entries()].map(([key, { pairs: gPairs, value }]) => (
            <GroupSection
              key={key}
              title={key}
              pairs={gPairs}
              value={value}
              visible={visibleColumns}
              selectedIds={selectedIds}
              onToggleId={toggleId}
              onToggleGroup={toggleGroup}
              searchTerm={searchTerm}
              itemNamePlural={itemNamePlural}
            />
          ))
        ) : (
          pairs.map((pair) => (
            <PairRow
              key={pair.id}
              pair={pair}
              visible={visibleColumns}
              isSelected={selectedIds.includes(pair.id)}
              onToggle={() => toggleId(pair.id)}
              searchTerm={searchTerm}
            />
          ))
        )}
      </div>

      {/* Pagination */}
      {pagination && (
        <div className="flex items-center justify-between mt-4 flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <p className="text-sm text-gray-500">
              Showing {((pagination.page - 1) * perPage) + 1}–{Math.min(pagination.page * perPage, pagination.total)} of {pagination.total} {itemNamePlural.toLowerCase()}
            </p>
            <select
              value={perPage}
              onChange={(e) => onPerPageChange(Number(e.target.value))}
              className="text-sm border border-gray-200 rounded-lg px-2 py-1 text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#D97706]"
            >
              {[50, 100, 250].map((n) => (
                <option key={n} value={n}>Show {n}</option>
              ))}
            </select>
          </div>

          {pagination.total_pages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onPageChange(1)}
                disabled={pagination.page === 1}
                className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-colors"
                aria-label="First page"
              >
                <IconChevronLeft size={14} className="text-gray-500" />
              </button>
              <button
                onClick={() => onPageChange(pagination.page - 1)}
                disabled={pagination.page === 1}
                className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >
                Prev
              </button>

              {Array.from({ length: Math.min(5, pagination.total_pages) }, (_, i) => {
                const start = Math.max(1, Math.min(pagination.page - 2, pagination.total_pages - 4));
                const p = start + i;
                return (
                  <button
                    key={p}
                    onClick={() => onPageChange(p)}
                    className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                      p === pagination.page
                        ? 'bg-[#D97706] text-white border-[#D97706]'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}

              <button
                onClick={() => onPageChange(pagination.page + 1)}
                disabled={pagination.page === pagination.total_pages}
                className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >
                Next
              </button>
              <button
                onClick={() => onPageChange(pagination.total_pages)}
                disabled={pagination.page === pagination.total_pages}
                className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition-colors"
                aria-label="Last page"
              >
                <IconChevronRight size={14} className="text-gray-500" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
