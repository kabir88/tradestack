'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PERM } from '@tradestack/types';
import { Topbar } from '@/components/layout/Topbar';
import { api, ApiError } from '@/lib/api';
import { money } from '@/lib/money';
import { usePermission } from '@/lib/permissions';
import { num, type ProductList, type ProductSummary, type TrackingMode } from '@/lib/products';

function StatCard({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 px-5 py-4">
      <p className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-1">{label}</p>
      <p className={`text-2xl font-bold ${tone ?? 'text-[#111827]'}`}>{value}</p>
    </div>
  );
}

function priceRange(p: ProductSummary): string {
  const min = p.minPrice === null ? null : num(p.minPrice);
  const max = p.maxPrice === null ? null : num(p.maxPrice);
  if (min === null || max === null) return '—';
  return min === max ? money(min) : `${money(min)} – ${money(max)}`;
}

function TypeBadge({ mode }: { mode: TrackingMode }) {
  return mode === 'SERIALIZED' ? (
    <span className="inline-flex rounded px-2 py-0.5 text-[11px] font-medium bg-violet-50 text-violet-700">One-off units</span>
  ) : (
    <span className="inline-flex rounded px-2 py-0.5 text-[11px] font-medium bg-sky-50 text-sky-700">Stock count</span>
  );
}

export default function ProductsPage() {
  const router = useRouter();
  const canView = usePermission(PERM.INVENTORY_READ);
  const canWrite = usePermission(PERM.INVENTORY_WRITE);

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [category, setCategory] = useState('');
  const [mode, setMode] = useState<'' | TrackingMode>('');
  const [lowStock, setLowStock] = useState(false);
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [categories, setCategories] = useState<string[]>([]);
  const [data, setData] = useState<ProductList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!canView) router.replace('/settings');
  }, [canView, router]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => { setPage(1); }, [debounced, category, mode, lowStock, archived]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page), per_page: '50' });
    if (debounced.trim()) params.set('search', debounced.trim());
    if (category) params.set('category', category);
    if (mode) params.set('trackingMode', mode);
    if (lowStock) params.set('lowStock', 'true');
    if (archived) params.set('archived', 'true');
    try {
      setData(await api.get<ProductList>(`/products?${params.toString()}`));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [page, debounced, category, mode, lowStock, archived]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    api.get<string[]>('/products/categories').then(setCategories).catch(() => setCategories([]));
  }, []);

  if (!canView) return null;

  const products = data?.products ?? [];
  const totalValue = products.reduce((s, p) => s + num(p.stockValue), 0);
  const lowCount = products.filter((p) => p.lowStock).length;
  const total = data?.pagination.total ?? 0;
  const filtered = Boolean(debounced || category || mode || lowStock);

  return (
    <>
      <Topbar title="Products" />
      <main className="flex-1 p-4 md:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 mb-6">
          <StatCard label={archived ? 'Archived products' : 'Products'} value={loading && !data ? '—' : String(total)} />
          <StatCard label="Stock value (this page)" value={loading && !data ? '—' : money(totalValue)} />
          <StatCard label="Low stock (this page)" value={loading && !data ? '—' : String(lowCount)} tone={lowCount ? 'text-red-600' : undefined} />
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3 mb-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, brand, category or SKU"
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent bg-white"
          />
          <div className="flex flex-wrap gap-2">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white">
              <option value="">All categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={mode} onChange={(e) => setMode(e.target.value as '' | TrackingMode)} className="border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white">
              <option value="">All types</option>
              <option value="QUANTITY">Stock count</option>
              <option value="SERIALIZED">One-off units</option>
            </select>
            <button
              onClick={() => setLowStock((v) => !v)}
              className={`px-3 py-2.5 rounded-lg text-sm font-medium border transition-colors ${lowStock ? 'bg-red-50 border-red-200 text-red-700' : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'}`}
            >
              Low stock
            </button>
            <button
              onClick={() => setArchived((v) => !v)}
              className={`px-3 py-2.5 rounded-lg text-sm font-medium border transition-colors ${archived ? 'bg-gray-800 border-gray-800 text-white' : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'}`}
            >
              Archived
            </button>
            {canWrite && (
              <Link href="/products/new" className="inline-flex items-center bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors">
                + Add product
              </Link>
            )}
          </div>
        </div>

        {error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>
        ) : !loading && products.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 px-6 py-14 text-center">
            <p className="text-sm font-medium text-gray-900 mb-1">{filtered ? 'No products match' : archived ? 'No archived products' : 'No products yet'}</p>
            <p className="text-sm text-gray-500 mb-5">
              {filtered ? 'Try a different search or filter.' : 'Add what you sell, with its variants, prices and stock.'}
            </p>
            {canWrite && !filtered && !archived && (
              <Link href="/products/new" className="inline-flex bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-medium px-4 py-2 rounded-lg">
                + Add your first product
              </Link>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="hidden md:grid grid-cols-[minmax(0,2.2fr)_1fr_0.7fr_0.9fr_1fr_1.2fr] gap-3 px-5 py-3 border-b border-gray-100 text-xs font-medium text-gray-400 uppercase tracking-wide">
              <span>Product</span><span>Type</span><span className="text-right">Variants</span>
              <span className="text-right">In stock</span><span className="text-right">Stock value</span><span className="text-right">Price</span>
            </div>
            {(loading && !data ? Array.from({ length: 5 }) : products).map((p, i) => {
              if (!p) {
                return <div key={i} className="h-14 border-b border-gray-50 animate-pulse bg-gray-50/50" />;
              }
              const prod = p as ProductSummary;
              return (
                <Link
                  key={prod.id}
                  href={`/products/${prod.id}`}
                  className="grid grid-cols-2 md:grid-cols-[minmax(0,2.2fr)_1fr_0.7fr_0.9fr_1fr_1.2fr] gap-3 px-5 py-3.5 border-b border-gray-50 last:border-0 hover:bg-amber-50/40 transition-colors items-center"
                >
                  <div className="min-w-0 col-span-2 md:col-span-1">
                    <p className="text-sm font-medium text-gray-900 truncate">{prod.name}</p>
                    <p className="text-xs text-gray-400 truncate">{[prod.brand, prod.category].filter(Boolean).join(' · ') || '—'}</p>
                  </div>
                  <div><TypeBadge mode={prod.trackingMode} /></div>
                  <p className="text-sm text-gray-600 md:text-right">{prod.variantCount} <span className="md:hidden text-gray-400">variants</span></p>
                  <p className={`text-sm md:text-right font-medium ${prod.lowStock ? 'text-red-600' : 'text-gray-900'}`}>
                    {prod.onHand} <span className="text-xs font-normal text-gray-400">{prod.trackingMode === 'QUANTITY' ? prod.unit : 'units'}</span>
                    {prod.available !== prod.onHand && <span className="block text-xs font-normal text-gray-400">{prod.available} available</span>}
                  </p>
                  <p className="text-sm text-gray-600 md:text-right">{money(num(prod.stockValue))}</p>
                  <p className="text-sm text-gray-900 md:text-right">{priceRange(prod)}</p>
                </Link>
              );
            })}
          </div>
        )}

        {data && data.pagination.totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 text-sm text-gray-500">
            <span>Page {data.pagination.page} of {data.pagination.totalPages}</span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40">Previous</button>
              <button disabled={page >= data.pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
