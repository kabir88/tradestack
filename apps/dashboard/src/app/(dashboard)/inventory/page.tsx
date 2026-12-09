'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Topbar } from '@/components/layout/Topbar';
import { PairTable, type GroupByKey } from '@/components/inventory/PairTable';
import { InventorySearch } from '@/components/inventory/InventorySearch';
import { QuickFilters, type QuickFilterKey } from '@/components/inventory/QuickFilters';
import { AdvancedFiltersPanel, countActiveAdvancedFilters } from '@/components/inventory/AdvancedFiltersPanel';
import { SavedViewsTabs, type SavedView } from '@/components/inventory/SavedViewsTabs';
import { ColumnVisibilityPopover, loadVisibleColumns, type ColumnKey } from '@/components/inventory/ColumnVisibilityPopover';
import { BulkActionBar } from '@/components/inventory/BulkActionBar';
import { InventorySummaryBar } from '@/components/inventory/InventorySummaryBar';
import { usePairs, type PairFilters } from '@/hooks/usePairs';
import { usePermission } from '@/lib/permissions';
import { PERM } from '@tradestack/types';
import { getSchema } from '@/lib/schema';

const PER_PAGE_DEFAULT = 50;

function hasActiveFilters(f: PairFilters): boolean {
  return !!(
    f.search || f.status || f.statuses?.length ||
    f.brandId || f.modelId || f.colorwayId ||
    f.conditionGrade || f.conditionGrades?.length ||
    f.sizeUsMin != null || f.sizeUsMax != null ||
    f.askingPriceMin != null || f.askingPriceMax != null ||
    f.daysHeldMin != null || f.daysHeldMax != null ||
    f.sourceId || f.sourceIds?.length || f.photosNeeded
  );
}

export default function InventoryPage() {
  const canWrite = usePermission(PERM.INVENTORY_WRITE);
  const schema = getSchema();
  const [filters, setFilters] = useState<PairFilters>({ per_page: PER_PAGE_DEFAULT });
  const [searchInput, setSearchInput] = useState('');
  const [focusSignal, setFocusSignal] = useState(0);
  const [quickFilter, setQuickFilter] = useState<QuickFilterKey>('all');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [visibleColumns, setVisibleColumns] = useState<ColumnKey[]>(loadVisibleColumns);
  const [groupBy, setGroupBy] = useState<GroupByKey>('none');
  const [colVisOpen, setColVisOpen] = useState(false);
  const [activeViewId, setActiveViewId] = useState('all');
  const searchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { pairs, pagination, loading, error, refetch } = usePairs(filters);

  // Debounce search input → filters.search
  useEffect(() => {
    if (searchDebounce.current) clearTimeout(searchDebounce.current);
    searchDebounce.current = setTimeout(() => {
      setFilters((f) => ({ ...f, search: searchInput || undefined, page: 1 }));
    }, 300);
    return () => { if (searchDebounce.current) clearTimeout(searchDebounce.current); };
  }, [searchInput]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === '/' && !isInput) {
        e.preventDefault();
        setFocusSignal((s) => s + 1);
      }
      if (e.key === 'Escape') {
        if (searchInput) {
          setSearchInput('');
          setFilters((f) => ({ ...f, search: undefined }));
        }
        if (showAdvanced) setShowAdvanced(false);
        if (selectedIds.length) setSelectedIds([]);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [searchInput, showAdvanced, selectedIds.length]);

  const handleViewSelect = useCallback((view: SavedView) => {
    setActiveViewId(view.id);
    setFilters({ ...view.filters, per_page: filters.per_page ?? PER_PAGE_DEFAULT, page: 1 });
    setSearchInput(view.filters.search ?? '');
    setSelectedIds([]);
  }, [filters.per_page]);

  const handleQuickFilter = useCallback((key: QuickFilterKey, params: Partial<PairFilters>) => {
    setQuickFilter(key);
    setFilters((f) => ({ ...f, ...params, page: 1 }));
    setActiveViewId('');
    setSelectedIds([]);
  }, []);

  const handleAdvancedApply = useCallback((partial: Partial<PairFilters>) => {
    setFilters((f) => ({ ...f, ...partial, page: 1 }));
    setSelectedIds([]);
  }, []);

  const handleAdvancedClear = useCallback(() => {
    setFilters((f) => ({
      per_page: f.per_page,
      sort: f.sort,
      search: f.search,
      page: 1,
    }));
    setSelectedIds([]);
  }, []);

  const handleSort = useCallback((sort: string) => {
    setFilters((f) => ({ ...f, sort: sort || undefined, page: 1 }));
  }, []);

  const handlePageChange = useCallback((page: number) => {
    setFilters((f) => ({ ...f, page }));
    setSelectedIds([]);
  }, []);

  const handlePerPageChange = useCallback((per_page: number) => {
    setFilters((f) => ({ ...f, per_page, page: 1 }));
    setSelectedIds([]);
  }, []);

  const advancedCount = countActiveAdvancedFilters(filters);
  const currentSort = filters.sort ?? '';
  const currentPerPage = filters.per_page ?? PER_PAGE_DEFAULT;

  return (
    <>
      <Topbar title="Inventory" />
      <main className="flex-1 p-4 md:p-6">

        {/* Top bar */}
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <SavedViewsTabs
            activeId={activeViewId}
            currentFilters={filters}
            hasActiveFilters={hasActiveFilters(filters)}
            onSelect={handleViewSelect}
          />
          <div className="flex items-center gap-2 ml-auto">
            {/* Group-by selector */}
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as GroupByKey)}
              className="text-sm border border-gray-200 rounded-lg px-2.5 py-2 text-gray-600 focus:outline-none focus:ring-2 focus:ring-[#D97706] bg-white"
            >
              <option value="none">No grouping</option>
              <option value="brand">By brand</option>
              <option value="model">By model</option>
              <option value="status">By status</option>
              <option value="colorway">By {schema.variant_name.toLowerCase()}</option>
            </select>

            <ColumnVisibilityPopover
              open={colVisOpen}
              onToggle={() => setColVisOpen((o) => !o)}
              visible={visibleColumns}
              onChange={setVisibleColumns}
            />

            {canWrite && (
              <Link
                href="/inventory/add"
                className="inline-flex items-center gap-2 bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
              >
                + Add {schema.item_name.toLowerCase()}
              </Link>
            )}
          </div>
        </div>

        {/* Search + quick filters */}
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <InventorySearch
              value={searchInput}
              onChange={setSearchInput}
              focusSignal={focusSignal}
            />
          </div>

          <QuickFilters
            active={quickFilter}
            onChange={handleQuickFilter}
          />

          <button
            onClick={() => setShowAdvanced((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium border rounded-lg transition-colors ${
              showAdvanced || advancedCount > 0
                ? 'bg-[#FEF3C7] border-[#FCD34D] text-[#92400E]'
                : 'border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            Filters
            {advancedCount > 0 && (
              <span className="bg-[#D97706] text-white text-xs font-semibold rounded-full w-4 h-4 flex items-center justify-center leading-none">
                {advancedCount}
              </span>
            )}
          </button>
        </div>

        {/* Advanced filters panel */}
        <AdvancedFiltersPanel
          open={showAdvanced}
          filters={filters}
          onApply={handleAdvancedApply}
          onClear={handleAdvancedClear}
        />

        {/* Bulk action bar (shown when items selected) */}
        <BulkActionBar
          selectedIds={selectedIds}
          allPairs={pairs}
          onDeselect={() => setSelectedIds([])}
          onUpdated={() => { void refetch(); }}
        />

        {/* Inventory summary bar */}
        <InventorySummaryBar
          pairs={pairs}
          pagination={pagination}
          loading={loading}
        />

        {/* Pair table */}
        <PairTable
          pairs={pairs}
          pagination={pagination}
          loading={loading}
          error={error}
          sort={currentSort}
          onSort={handleSort}
          visibleColumns={visibleColumns}
          groupBy={groupBy}
          selectedIds={selectedIds}
          onSelectIds={setSelectedIds}
          onPageChange={handlePageChange}
          onPerPageChange={handlePerPageChange}
          perPage={currentPerPage}
          searchTerm={searchInput}
        />
      </main>
    </>
  );
}
