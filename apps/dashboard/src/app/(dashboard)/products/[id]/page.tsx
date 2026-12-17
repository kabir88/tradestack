'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PERM } from '@tradestack/types';
import { Topbar } from '@/components/layout/Topbar';
import { StockChangeModal } from '@/components/products/StockChangeModal';
import { VariantModal } from '@/components/products/VariantModal';
import { useToast } from '@/components/Toast';
import { api, ApiError } from '@/lib/api';
import { businessDate, money } from '@/lib/money';
import { usePermission } from '@/lib/permissions';
import {
  MOVEMENT_LABELS,
  num,
  variantStock,
  type Location,
  type Movement,
  type ProductDetail,
  type Variant,
} from '@/lib/products';

const STATUS_STYLE: Record<string, string> = {
  AVAILABLE: 'bg-emerald-50 text-emerald-700',
  RESERVED: 'bg-amber-50 text-amber-700',
  CONSIGNED: 'bg-sky-50 text-sky-700',
  SOLD: 'bg-gray-100 text-gray-500',
  RETURNED: 'bg-violet-50 text-violet-700',
};

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
      <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wide mb-0.5">{label}</p>
      <p className={`text-lg font-bold ${tone ?? 'text-gray-900'}`}>{value}</p>
    </div>
  );
}

export default function ProductPage() {
  const { id } = useParams<{ id: string }>();
  const canWrite = usePermission(PERM.INVENTORY_WRITE);
  const { success, error: toastError } = useToast();

  const [detail, setDetail] = useState<ProductDetail | null>(null);
  const [locations, setLocations] = useState<Location[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [changing, setChanging] = useState<Variant | null>(null);
  const [editing, setEditing] = useState<Variant | 'new' | null>(null);
  const [editDetails, setEditDetails] = useState(false);
  const [form, setForm] = useState({ name: '', brand: '', category: '', description: '' });

  const load = useCallback(async () => {
    try {
      const [d, l] = await Promise.all([
        api.get<ProductDetail>(`/products/${id}`),
        api.get<Location[]>('/locations'),
      ]);
      setDetail(d);
      setLocations(l);
      setForm({ name: d.product.name, brand: d.product.brand ?? '', category: d.product.category ?? '', description: d.product.description ?? '' });
      if (d.product.trackingMode === 'QUANTITY') {
        const h = await api.get<{ movements: Movement[] }>(`/stock/movements?productId=${id}&per_page=50`);
        setMovements(h.movements);
      }
      setError('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load product');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  async function saveDetails(patch: Record<string, unknown>, done: string) {
    try {
      await api.patch(`/products/${id}`, patch);
      success(done);
      setEditDetails(false);
      await load();
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to save');
    }
  }

  if (loading) {
    return (
      <>
        <Topbar title="Loading…" />
        <main className="flex-1 p-4 md:p-6"><div className="max-w-5xl mx-auto h-64 bg-gray-100 rounded-xl animate-pulse" /></main>
      </>
    );
  }
  if (error || !detail) {
    return (
      <>
        <Topbar title="Product" />
        <main className="flex-1 p-4 md:p-6">
          <div className="max-w-5xl mx-auto bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error || 'Product not found'}</div>
        </main>
      </>
    );
  }

  const { product, summary, variants, stock, units } = detail;
  const quantity = product.trackingMode === 'QUANTITY';
  const unitWord = quantity ? product.unit : 'units';
  const locationName = (lid: string | null) => locations.find((l) => l.id === lid)?.name ?? '—';
  const variantName = (vid: string) => {
    const v = variants.find((x) => x.id === vid);
    return v?.name || 'Standard';
  };
  const activeVariants = variants.filter((v) => v.isActive);
  const archivedVariants = variants.filter((v) => !v.isActive);
  const unsold = units.filter((u) => u.status !== 'SOLD');

  return (
    <>
      <Topbar title={product.name} />
      <main className="flex-1 p-4 md:p-6">
        <div className="max-w-5xl mx-auto space-y-5">
          <Link href="/products" className="text-sm text-gray-500 hover:text-gray-800">← Products</Link>

          {/* Header */}
          <section className="bg-white rounded-xl border border-gray-200 p-5">
            {editDetails ? (
              <div className="grid sm:grid-cols-2 gap-3">
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="sm:col-span-2 border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="Name" />
                <input value={form.brand} onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))} className="border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="Brand" />
                <input value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className="border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="Category" />
                <textarea rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="sm:col-span-2 border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none" placeholder="Description" />
                <div className="sm:col-span-2 flex gap-2 justify-end">
                  <button onClick={() => setEditDetails(false)} className="px-4 py-2 text-sm border border-gray-300 rounded-lg">Cancel</button>
                  <button
                    onClick={() => { void saveDetails({ name: form.name.trim(), brand: form.brand.trim() || null, category: form.category.trim() || null, description: form.description.trim() || null }, 'Product saved'); }}
                    disabled={!form.name.trim()}
                    className="px-4 py-2 text-sm bg-[#D97706] text-white rounded-lg disabled:opacity-50"
                  >Save</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-lg font-semibold text-gray-900">{product.name}</h1>
                    <span className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium ${quantity ? 'bg-sky-50 text-sky-700' : 'bg-violet-50 text-violet-700'}`}>
                      {quantity ? 'Stock count' : 'One-off units'}
                    </span>
                    {!product.isActive && <span className="inline-flex rounded px-2 py-0.5 text-[11px] font-medium bg-gray-100 text-gray-600">Archived</span>}
                  </div>
                  <p className="text-sm text-gray-500 mt-0.5">{[product.brand, product.category].filter(Boolean).join(' · ') || 'No brand or category'}</p>
                  {product.description && <p className="text-sm text-gray-600 mt-2 whitespace-pre-line">{product.description}</p>}
                </div>
                {canWrite && (
                  <div className="flex gap-2 shrink-0">
                    <button onClick={() => setEditDetails(true)} className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">Edit</button>
                    <button
                      onClick={() => { void saveDetails({ isActive: !product.isActive }, product.isActive ? 'Product archived' : 'Product restored'); }}
                      className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
                    >{product.isActive ? 'Archive' : 'Restore'}</button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="In stock" value={`${summary?.onHand ?? 0} ${unitWord}`} tone={summary?.lowStock ? 'text-red-600' : undefined} />
            <Stat label="Available" value={`${summary?.available ?? 0} ${unitWord}`} />
            <Stat label="Stock value (cost)" value={money(num(summary?.stockValue))} />
            <Stat
              label="Price"
              value={summary?.minPrice == null ? '—' : num(summary.minPrice) === num(summary.maxPrice) ? money(num(summary.minPrice)) : `${money(num(summary.minPrice))} – ${money(num(summary.maxPrice))}`}
            />
          </div>

          {/* Variants */}
          <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-900">Variants</h2>
              {canWrite && <button onClick={() => setEditing('new')} className="text-sm font-medium text-[#D97706] hover:underline">+ Add variant</button>}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[620px]">
                <thead>
                  <tr className="text-xs text-gray-400 uppercase tracking-wide border-b border-gray-50">
                    <th className="text-left font-medium px-5 py-2.5">Variant</th>
                    <th className="text-left font-medium px-3 py-2.5">SKU</th>
                    <th className="text-right font-medium px-3 py-2.5">Cost</th>
                    <th className="text-right font-medium px-3 py-2.5">Price</th>
                    <th className="text-right font-medium px-3 py-2.5">In stock</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {activeVariants.map((v) => {
                    const s = variantStock(stock, v.id);
                    const low = quantity && v.reorderLevel > 0 && s.onHand <= v.reorderLevel;
                    return (
                      <tr key={v.id} className="border-b border-gray-50 last:border-0">
                        <td className="px-5 py-3 text-gray-900">{v.name || 'Standard'}</td>
                        <td className="px-3 py-3 text-gray-500 font-mono text-xs">{v.sku ?? '—'}</td>
                        <td className="px-3 py-3 text-right text-gray-600">{money(num(v.costPrice))}</td>
                        <td className="px-3 py-3 text-right text-gray-900">{money(num(v.sellingPrice))}</td>
                        <td className={`px-3 py-3 text-right font-medium ${low ? 'text-red-600' : 'text-gray-900'}`}>
                          {s.onHand}
                          {low && <span className="block text-[11px] font-normal">low (≤ {v.reorderLevel})</span>}
                          {!quantity && s.available !== s.onHand && <span className="block text-[11px] font-normal text-gray-400">{s.available} available</span>}
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          {canWrite && quantity && (
                            <button onClick={() => setChanging(v)} className="text-sm font-medium text-[#D97706] hover:underline mr-3">Change stock</button>
                          )}
                          {canWrite && !quantity && (
                            <Link
                              href={`/inventory/add?variantId=${encodeURIComponent(v.id)}&productId=${encodeURIComponent(product.id)}&label=${encodeURIComponent(`${product.name}${v.name ? ` — ${v.name}` : ''}`)}`}
                              className="text-sm font-medium text-[#D97706] hover:underline mr-3"
                            >Add unit</Link>
                          )}
                          {canWrite && <button onClick={() => setEditing(v)} className="text-sm text-gray-500 hover:underline">Edit</button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {archivedVariants.length > 0 && (
              <p className="px-5 py-3 text-xs text-gray-400 border-t border-gray-50">
                Archived: {archivedVariants.map((v, i) => (
                  <span key={v.id}>{i > 0 && ', '}<button onClick={() => setEditing(v)} className="hover:underline">{v.name || 'Standard'}</button></span>
                ))}
              </p>
            )}
          </section>

          {/* Stock by location (only when there is more than one) */}
          {quantity && locations.length > 1 && stock.length > 0 && (
            <section className="bg-white rounded-xl border border-gray-200 p-5">
              <h2 className="text-sm font-semibold text-gray-900 mb-3">Stock by location</h2>
              <div className="space-y-1.5 text-sm">
                {stock.filter((s) => s.onHand !== 0).map((s) => (
                  <div key={`${s.variantId}-${s.locationId}`} className="flex justify-between">
                    <span className="text-gray-600">{variantName(s.variantId)} · {locationName(s.locationId)}</span>
                    <span className="font-medium text-gray-900">{s.onHand}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Units (one-off products) */}
          {!quantity && (
            <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h2 className="text-sm font-semibold text-gray-900">Units</h2>
                <p className="text-xs text-gray-500">{unsold.length} in stock · {units.length - unsold.length} sold</p>
              </div>
              {units.length === 0 ? (
                <p className="px-5 py-8 text-sm text-gray-500 text-center">No units yet. Use “Add unit” on a variant above.</p>
              ) : (
                <div className="divide-y divide-gray-50">
                  {units.map((u) => (
                    <Link key={u.id} href={`/inventory/${u.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-amber-50/40">
                      <div className="min-w-0">
                        <p className="text-sm font-mono text-gray-900">{u.internalRef}</p>
                        <p className="text-xs text-gray-500 truncate">{variantName(u.variantId)} · {u.conditionGrade} · {locationName(u.locationId)}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm text-gray-900">{money(num(u.askingPrice))}</span>
                        <span className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium ${STATUS_STYLE[u.status] ?? 'bg-gray-100 text-gray-600'}`}>{u.status.toLowerCase()}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Stock history (counted products) */}
          {quantity && (
            <section className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h2 className="text-sm font-semibold text-gray-900">Stock history</h2>
              </div>
              {movements.length === 0 ? (
                <p className="px-5 py-8 text-sm text-gray-500 text-center">No stock changes yet.</p>
              ) : (
                <div className="divide-y divide-gray-50">
                  {movements.map((m) => (
                    <div key={m.id} className="flex items-start justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="text-sm text-gray-900">{MOVEMENT_LABELS[m.type] ?? m.type} · {variantName(m.variantId)}</p>
                        <p className="text-xs text-gray-500 truncate">
                          {businessDate(m.createdAt, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          {m.user?.name ? ` · ${m.user.name}` : ''}
                          {locations.length > 1 ? ` · ${locationName(m.locationId)}` : ''}
                          {m.note ? ` · ${m.note}` : ''}
                        </p>
                      </div>
                      <span className={`text-sm font-semibold shrink-0 ${m.quantity > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {changing && (
        <StockChangeModal
          variant={changing}
          variantLabel={`${product.name}${changing.name ? ` — ${changing.name}` : ''}`}
          unit={product.unit}
          locations={locations.filter((l) => l.isActive)}
          onHandByLocation={Object.fromEntries(stock.filter((s) => s.variantId === changing.id).map((s) => [s.locationId, s.onHand]))}
          onClose={() => setChanging(null)}
          onSaved={() => { setChanging(null); success('Stock updated'); void load(); }}
        />
      )}
      {editing && (
        <VariantModal
          productId={product.id}
          mode={product.trackingMode}
          variant={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); success('Variant saved'); void load(); }}
        />
      )}
    </>
  );
}
