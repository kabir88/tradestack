'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PERM } from '@tradestack/types';
import { Topbar } from '@/components/layout/Topbar';
import { api, ApiError } from '@/lib/api';
import { currencySymbol } from '@/lib/money';
import { usePermission } from '@/lib/permissions';
import { combineOptions, UNITS, type Location, type ProductDetail, type TrackingMode } from '@/lib/products';

const input =
  'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent bg-white';
const cell =
  'w-full border border-gray-200 rounded-md px-2 py-1.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent bg-white';

interface VariantRow {
  key: string;
  name: string;
  attributes: Record<string, string>;
  sku: string;
  costPrice: string;
  sellingPrice: string;
  openingStock: string;
  reorderLevel: string;
}

let rowKey = 0;
function newRow(name = '', attributes: Record<string, string> = {}, base?: Partial<VariantRow>): VariantRow {
  rowKey += 1;
  return {
    key: `r${rowKey}`,
    name,
    attributes,
    sku: '',
    costPrice: base?.costPrice ?? '',
    sellingPrice: base?.sellingPrice ?? '',
    openingStock: base?.openingStock ?? '',
    reorderLevel: base?.reorderLevel ?? '',
  };
}

function skuFrom(productName: string, variantName: string): string {
  const part = (s: string, n: number) => s.toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, n);
  return [part(productName, 6), ...variantName.split('/').map((v) => part(v, 4))].filter(Boolean).join('-');
}

export default function NewProductPage() {
  const router = useRouter();
  const canWrite = usePermission(PERM.INVENTORY_WRITE);
  const symbol = currencySymbol();

  const [mode, setMode] = useState<TrackingMode>('QUANTITY');
  const [details, setDetails] = useState({ name: '', brand: '', category: '', unit: 'piece', description: '' });
  const [options, setOptions] = useState<Array<{ name: string; values: string }>>([]);
  const [rows, setRows] = useState<VariantRow[]>([newRow('')]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [locationId, setLocationId] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!canWrite) router.replace('/products');
  }, [canWrite, router]);

  useEffect(() => {
    api.get<Location[]>('/locations').then((l) => {
      const active = l.filter((x) => x.isActive);
      setLocations(active);
      setLocationId(active.find((x) => x.isDefault)?.id ?? active[0]?.id ?? '');
    }).catch(() => setLocations([]));
    api.get<string[]>('/products/categories').then(setCategories).catch(() => setCategories([]));
  }, []);

  const hasOptions = options.some((o) => o.name.trim() && o.values.trim());

  // Rebuild the variant rows whenever the options change, keeping what was typed for rows that survive.
  const combos = useMemo(
    () => combineOptions(options.map((o) => ({ name: o.name, values: o.values.split(',') }))),
    [options],
  );
  useEffect(() => {
    if (!hasOptions) return;
    setRows((prev) => {
      const byName = new Map(prev.map((r) => [r.name, r]));
      const first = prev[0];
      return combos.map((c) => byName.get(c.name) ?? newRow(c.name, c.attributes, first));
    });
  }, [combos, hasOptions]);

  function setRow(key: string, field: keyof VariantRow, value: string) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }

  function applyToAll(field: 'costPrice' | 'sellingPrice' | 'openingStock' | 'reorderLevel') {
    const value = rows[0]?.[field] ?? '';
    setRows((rs) => rs.map((r) => ({ ...r, [field]: value })));
  }

  function fillSkus() {
    setRows((rs) => rs.map((r) => (r.sku ? r : { ...r, sku: skuFrom(details.name, r.name || 'STD') })));
  }

  async function save() {
    setError('');
    if (!details.name.trim()) { setError('Give the product a name'); return; }
    if (!rows.length) { setError('Add at least one variant'); return; }
    if (rows.length > 1 && rows.some((r) => !r.name.trim())) { setError('Name every variant, or use options to generate them'); return; }
    const skus = rows.map((r) => r.sku.trim().toLowerCase()).filter(Boolean);
    if (new Set(skus).size !== skus.length) { setError('Two variants have the same SKU'); return; }

    const n = (s: string) => (s.trim() === '' ? undefined : Number(s));
    const bad = rows.find((r) => [r.costPrice, r.sellingPrice, r.openingStock, r.reorderLevel].some((v) => v.trim() !== '' && (!Number.isFinite(Number(v)) || Number(v) < 0)));
    if (bad) { setError(`Check the numbers for ${bad.name || 'the variant'}: they must be zero or more`); return; }

    setSaving(true);
    try {
      const created = await api.post<ProductDetail>('/products', {
        name: details.name.trim(),
        brand: details.brand.trim() || null,
        category: details.category.trim() || null,
        unit: mode === 'QUANTITY' ? details.unit : 'piece',
        description: details.description.trim() || null,
        trackingMode: mode,
        locationId: locationId || null,
        variants: rows.map((r) => ({
          name: r.name.trim(),
          attributes: r.attributes,
          sku: r.sku.trim() || null,
          costPrice: n(r.costPrice),
          sellingPrice: n(r.sellingPrice),
          reorderLevel: mode === 'QUANTITY' ? n(r.reorderLevel) : undefined,
          openingStock: mode === 'QUANTITY' ? n(r.openingStock) : undefined,
        })),
      });
      router.push(`/products/${created.product.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save product');
      setSaving(false);
    }
  }

  if (!canWrite) return null;

  return (
    <>
      <Topbar title="Add product" />
      <main className="flex-1 p-4 md:p-6">
        <div className="max-w-4xl mx-auto space-y-5">
          <Link href="/products" className="text-sm text-gray-500 hover:text-gray-800">← Products</Link>

          {/* How stock is tracked */}
          <section className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-900 mb-3">How do you keep stock of this product?</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {([
                ['QUANTITY', 'By count', 'Identical items you count, like 240 tins of milk or 18 black tees in size M.'],
                ['SERIALIZED', 'One by one', 'Each unit is unique with its own condition, serial number or photos, like phones, watches or resale sneakers.'],
              ] as const).map(([value, title, desc]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMode(value)}
                  className={`text-left rounded-lg border-2 p-4 transition-colors ${mode === value ? 'border-[#D97706] bg-amber-50/60' : 'border-gray-200 hover:border-gray-300'}`}
                >
                  <p className="text-sm font-semibold text-gray-900">{title}</p>
                  <p className="text-xs text-gray-500 mt-1">{desc}</p>
                </button>
              ))}
            </div>
          </section>

          {/* Details */}
          <section className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-900 mb-4">Details</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Name <span className="text-red-500">*</span></label>
                <input value={details.name} onChange={(e) => setDetails((d) => ({ ...d, name: e.target.value }))} className={input} placeholder="e.g. Classic Cotton T-shirt" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Brand</label>
                <input value={details.brand} onChange={(e) => setDetails((d) => ({ ...d, brand: e.target.value }))} className={input} placeholder="Optional" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Category</label>
                <input list="product-categories" value={details.category} onChange={(e) => setDetails((d) => ({ ...d, category: e.target.value }))} className={input} placeholder="e.g. Clothing" />
                <datalist id="product-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
              </div>
              {mode === 'QUANTITY' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Counted in</label>
                  <select value={details.unit} onChange={(e) => setDetails((d) => ({ ...d, unit: e.target.value }))} className={input}>
                    {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
              )}
              {mode === 'QUANTITY' && locations.length > 1 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Opening stock goes to</label>
                  <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className={input}>
                    {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Description</label>
                <textarea rows={2} value={details.description} onChange={(e) => setDetails((d) => ({ ...d, description: e.target.value }))} className={`${input} resize-none`} placeholder="Optional" />
              </div>
            </div>
          </section>

          {/* Options and variants */}
          <section className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-gray-900">Variants</h2>
                <p className="text-xs text-gray-500 mt-0.5">Add options like Size or Colour to create every combination, or keep a single variant.</p>
              </div>
              {options.length < 3 && (
                <button type="button" onClick={() => setOptions((o) => [...o, { name: o.length === 0 ? 'Size' : o.length === 1 ? 'Colour' : '', values: '' }])} className="text-sm font-medium text-[#D97706] hover:underline shrink-0">
                  + Add option
                </button>
              )}
            </div>

            {options.length > 0 && (
              <div className="space-y-2 mb-4">
                {options.map((o, i) => (
                  <div key={i} className="grid grid-cols-[140px_1fr_auto] gap-2 items-center">
                    <input value={o.name} onChange={(e) => setOptions((os) => os.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className={cell} placeholder="Option" />
                    <input value={o.values} onChange={(e) => setOptions((os) => os.map((x, j) => (j === i ? { ...x, values: e.target.value } : x)))} className={cell} placeholder="Values, separated by commas: S, M, L" />
                    <button type="button" onClick={() => { const next = options.filter((_, j) => j !== i); setOptions(next); if (!next.some((x) => x.name.trim() && x.values.trim())) setRows([newRow('')]); }} className="text-xs text-gray-400 hover:text-red-600 px-2">Remove</button>
                  </div>
                ))}
              </div>
            )}

            <div className="overflow-x-auto -mx-5 px-5">
              <table className="w-full text-sm min-w-[640px]">
                <thead>
                  <tr className="text-xs text-gray-400 uppercase tracking-wide">
                    <th className="text-left font-medium pb-2 pr-2">Variant</th>
                    <th className="text-left font-medium pb-2 pr-2">SKU <button type="button" onClick={fillSkus} className="normal-case tracking-normal text-[#D97706] hover:underline ml-1">fill</button></th>
                    <th className="text-left font-medium pb-2 pr-2">Cost ({symbol})</th>
                    <th className="text-left font-medium pb-2 pr-2">Price ({symbol})</th>
                    {mode === 'QUANTITY' && <th className="text-left font-medium pb-2 pr-2">In stock</th>}
                    {mode === 'QUANTITY' && <th className="text-left font-medium pb-2 pr-2" title="Warn when stock falls to this level">Low at</th>}
                    {!hasOptions && rows.length > 1 && <th />}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key} className="border-t border-gray-100">
                      <td className="py-2 pr-2">
                        {hasOptions ? (
                          <span className="text-gray-900">{r.name}</span>
                        ) : (
                          <input value={r.name} onChange={(e) => setRow(r.key, 'name', e.target.value)} className={cell} placeholder={rows.length === 1 ? 'Standard' : 'Variant name'} />
                        )}
                      </td>
                      <td className="py-2 pr-2"><input value={r.sku} onChange={(e) => setRow(r.key, 'sku', e.target.value)} className={cell} placeholder="Optional" /></td>
                      <td className="py-2 pr-2"><input inputMode="decimal" value={r.costPrice} onChange={(e) => setRow(r.key, 'costPrice', e.target.value)} className={cell} placeholder="0" /></td>
                      <td className="py-2 pr-2"><input inputMode="decimal" value={r.sellingPrice} onChange={(e) => setRow(r.key, 'sellingPrice', e.target.value)} className={cell} placeholder="0" /></td>
                      {mode === 'QUANTITY' && <td className="py-2 pr-2"><input inputMode="numeric" value={r.openingStock} onChange={(e) => setRow(r.key, 'openingStock', e.target.value)} className={cell} placeholder="0" /></td>}
                      {mode === 'QUANTITY' && <td className="py-2 pr-2"><input inputMode="numeric" value={r.reorderLevel} onChange={(e) => setRow(r.key, 'reorderLevel', e.target.value)} className={cell} placeholder="0" /></td>}
                      {!hasOptions && rows.length > 1 && (
                        <td className="py-2 text-right"><button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="text-xs text-gray-400 hover:text-red-600">Remove</button></td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3 text-xs">
              {!hasOptions && <button type="button" onClick={() => setRows((rs) => [...rs, newRow('', {}, rs[0])])} className="font-medium text-[#D97706] hover:underline">+ Add variant</button>}
              {rows.length > 1 && (
                <>
                  <span className="text-gray-400">Copy the first row to all:</span>
                  <button type="button" onClick={() => applyToAll('costPrice')} className="text-gray-600 hover:underline">cost</button>
                  <button type="button" onClick={() => applyToAll('sellingPrice')} className="text-gray-600 hover:underline">price</button>
                  {mode === 'QUANTITY' && <button type="button" onClick={() => applyToAll('openingStock')} className="text-gray-600 hover:underline">stock</button>}
                  {mode === 'QUANTITY' && <button type="button" onClick={() => applyToAll('reorderLevel')} className="text-gray-600 hover:underline">low at</button>}
                </>
              )}
            </div>
            {mode === 'SERIALIZED' && (
              <p className="mt-4 text-xs text-gray-500">After saving, add each unit with its own condition, price and photos from the product page.</p>
            )}
          </section>

          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">{error}</div>}

          <div className="flex justify-end gap-3 pb-8">
            <Link href="/products" className="px-5 py-2.5 text-sm font-medium border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</Link>
            <button type="button" onClick={() => { void save(); }} disabled={saving} className="px-5 py-2.5 text-sm font-medium bg-[#D97706] hover:bg-[#B45309] text-white rounded-lg disabled:opacity-50">
              {saving ? 'Saving…' : `Save product${rows.length > 1 ? ` with ${rows.length} variants` : ''}`}
            </button>
          </div>
        </div>
      </main>
    </>
  );
}
