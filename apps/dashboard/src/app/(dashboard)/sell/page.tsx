'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IconMinus, IconPlus, IconSearch, IconTrash, IconUser, IconX } from '@tabler/icons-react';
import { computeSale, PERM, type PricingResult } from '@tradestack/types';
import { Topbar } from '@/components/layout/Topbar';
import { api, ApiError } from '@/lib/api';
import { currencySymbol, getBusinessSettings, money } from '@/lib/money';
import { usePermission } from '@/lib/permissions';
import type { BuyerRow } from '@/lib/types';
import type { Location } from '@/lib/products';
import {
  MANUAL_PAYMENT_METHODS, PAYMENT_METHOD_LABELS, itemTitle,
  type PaymentMethod, type SaleDetail, type SellableItem,
} from '@/lib/sales';

const input =
  'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent bg-white';

interface CartLine {
  key: string;
  item: SellableItem;
  quantity: number;
  unitPrice: string;
  discount: string;
}

const toNum = (v: string | number | null | undefined) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export default function SellPage() {
  const router = useRouter();
  const canSeeCustomers = usePermission(PERM.BUYERS_READ);
  const settings = getBusinessSettings();
  const searchRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [results, setResults] = useState<SellableItem[]>([]);
  const [searching, setSearching] = useState(false);

  const [locations, setLocations] = useState<Location[]>([]);
  const [locationId, setLocationId] = useState('');
  const [customers, setCustomers] = useState<BuyerRow[]>([]);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customer, setCustomer] = useState<BuyerRow | null>(null);
  const [pickingCustomer, setPickingCustomer] = useState(false);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [orderDiscount, setOrderDiscount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [tendered, setTendered] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Search what can be sold (debounced).
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (debounced.trim()) params.set('search', debounced.trim());
    if (locationId) params.set('locationId', locationId);
    params.set('limit', '40');
    setSearching(true);
    api.get<SellableItem[]>(`/sales/items?${params.toString()}`)
      .then(setResults)
      .catch(() => setResults([]))
      .finally(() => setSearching(false));
  }, [debounced, locationId]);

  useEffect(() => {
    api.get<Location[]>('/locations')
      .then((ls) => {
        const active = ls.filter((l) => l.isActive);
        setLocations(active);
        setLocationId((active.find((l) => l.isDefault) ?? active[0])?.id ?? '');
      })
      .catch(() => setLocations([]));
    if (canSeeCustomers) {
      api.get<BuyerRow[]>('/buyers').then((bs) => setCustomers(bs.filter((b) => b.isActive !== false))).catch(() => setCustomers([]));
    }
  }, [canSeeCustomers]);

  const inCart = (item: SellableItem) => cart.find((l) => (item.pairId ? l.item.pairId === item.pairId : l.item.variantId === item.variantId && !l.item.pairId));

  function add(item: SellableItem) {
    setError('');
    const existing = inCart(item);
    if (existing) {
      if (item.pairId) return; // a unit is one of a kind
      if (existing.quantity >= item.available) { setError(`Only ${item.available} ${item.unit} of ${itemTitle(item)} in stock`); return; }
      setCart((c) => c.map((l) => (l.key === existing.key ? { ...l, quantity: l.quantity + 1 } : l)));
      return;
    }
    if (item.available <= 0) { setError(`${itemTitle(item)} is out of stock here`); return; }
    setCart((c) => [...c, { key: item.pairId ?? item.variantId ?? String(Math.random()), item, quantity: 1, unitPrice: String(toNum(item.unitPrice)), discount: '' }]);
  }

  function setQty(key: string, q: number) {
    setCart((c) => c.map((l) => {
      if (l.key !== key) return l;
      const max = l.item.pairId ? 1 : l.item.available;
      return { ...l, quantity: Math.max(1, Math.min(max, Math.floor(q) || 1)) };
    }));
  }

  function patch(key: string, change: Partial<CartLine>) {
    setCart((c) => c.map((l) => (l.key === key ? { ...l, ...change } : l)));
  }

  // Same rules the API uses, so the total shown is the total charged.
  const priced: PricingResult | null = useMemo(() => {
    if (!cart.length) return null;
    try {
      return computeSale({
        taxMode: settings.taxMode,
        orderDiscount: toNum(orderDiscount),
        lines: cart.map((l) => ({
          unitPrice: toNum(l.unitPrice),
          quantity: l.quantity,
          discount: toNum(l.discount),
          taxRate: l.item.taxRate == null || l.item.taxRate === '' ? settings.defaultTaxRate : toNum(l.item.taxRate),
        })),
      });
    } catch {
      return null;
    }
  }, [cart, orderDiscount, settings.taxMode, settings.defaultTaxRate]);

  const total = priced?.total ?? 0;
  const tenderedNum = tendered.trim() === '' ? total : toNum(tendered);
  const paying = Math.min(tenderedNum, total);
  const change = method === 'CASH' && tenderedNum > total ? tenderedNum - total : 0;
  const owed = Math.max(total - paying, 0);

  // Barcode scanners type the code and press Enter: add the single exact match.
  function onSearchEnter() {
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = results.filter((r) => r.sku?.toLowerCase() === q || r.unitRef?.toLowerCase() === q);
    const pick = exact.length === 1 ? exact[0] : results.length === 1 ? results[0] : undefined;
    if (pick) { add(pick); setSearch(''); }
  }

  async function completeSale() {
    setError('');
    if (!cart.length || !priced) { setError('Add at least one item'); return; }
    if (owed > 0 && !customer) { setError('Choose a customer for a sale that is not paid in full'); return; }
    setSaving(true);
    try {
      const sale = await api.post<SaleDetail>('/sales', {
        lines: cart.map((l) => ({
          variantId: l.item.pairId ? null : l.item.variantId,
          pairId: l.item.pairId,
          quantity: l.quantity,
          unitPrice: toNum(l.unitPrice),
          discount: toNum(l.discount) || null,
        })),
        orderDiscount: toNum(orderDiscount) || null,
        buyerId: customer?.id ?? null,
        locationId: locationId || null,
        note: note.trim() || null,
        payments: paying > 0 ? [{ amount: paying, method, reference: reference.trim() || null }] : [],
      });
      const params = new URLSearchParams({ new: '1' });
      if (change > 0) params.set('change', String(change));
      router.push(`/sales/${sale.id}?${params.toString()}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to record the sale');
      setSaving(false);
    }
  }

  const customerMatches = customers
    .filter((c) => {
      const q = customerQuery.trim().toLowerCase();
      return !q || c.name.toLowerCase().includes(q) || c.whatsappNumber.includes(q.replace(/\D/g, '') || '\u0000');
    })
    .slice(0, 8);

  return (
    <>
      <Topbar title="Sell" />
      <main className="flex-1 p-4 md:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-5 items-start">
          {/* Items */}
          <section className="bg-white rounded-xl border border-gray-200">
            <div className="p-4 border-b border-gray-200 flex gap-3">
              <div className="relative flex-1">
                <IconSearch size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  ref={searchRef}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onSearchEnter(); } }}
                  className={`${input} pl-9`}
                  placeholder="Search or scan: name, SKU, barcode, reference"
                  autoFocus
                />
              </div>
              {locations.length > 1 && (
                <select value={locationId} onChange={(e) => { setLocationId(e.target.value); setCart([]); }} className={`${input} w-44`} title="Selling from">
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              )}
            </div>

            <div className="p-4">
              {searching && !results.length ? (
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-3">
                  {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-20 bg-gray-100 rounded-lg animate-pulse" />)}
                </div>
              ) : results.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-10">
                  {debounced.trim() ? 'Nothing in stock matches that.' : 'No items in stock yet. Add products and stock first.'}
                </p>
              ) : (
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-3">
                  {results.map((r) => {
                    const line = inCart(r);
                    const left = r.available - (line?.quantity ?? 0);
                    const out = r.pairId ? !!line : left <= 0;
                    return (
                      <button
                        key={r.pairId ?? r.variantId}
                        onClick={() => add(r)}
                        disabled={out}
                        className={`text-left rounded-lg border px-3 py-2.5 transition-colors ${out ? 'border-gray-100 bg-gray-50 opacity-60' : 'border-gray-200 hover:border-[#D97706] hover:bg-amber-50/40'}`}
                      >
                        <p className="text-sm font-medium text-gray-900 line-clamp-2">{itemTitle(r)}</p>
                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                          {r.kind === 'UNIT' ? <span className="font-mono">{r.unitRef}</span> : r.sku ? <span className="font-mono">{r.sku}</span> : null}
                        </p>
                        <div className="flex items-center justify-between mt-1.5">
                          <span className="text-sm font-semibold text-gray-900">{money(r.unitPrice)}</span>
                          <span className={`text-xs ${left <= 0 ? 'text-red-500' : 'text-gray-500'}`}>
                            {r.kind === 'UNIT' ? (line ? 'In sale' : 'One of a kind') : `${Math.max(left, 0)} ${r.unit} left`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Sale */}
          <section className="bg-white rounded-xl border border-gray-200 lg:sticky lg:top-4">
            {/* Customer */}
            <div className="p-4 border-b border-gray-200">
              {customer ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <IconUser size={16} className="text-gray-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{customer.name}</p>
                      {toNum(customer.currentBalance) > 0 && (
                        <p className="text-xs text-red-600">Already owes {money(customer.currentBalance)}</p>
                      )}
                    </div>
                  </div>
                  <button onClick={() => setCustomer(null)} className="p-1 rounded hover:bg-gray-100 text-gray-400" title="Remove customer"><IconX size={16} /></button>
                </div>
              ) : pickingCustomer ? (
                <div>
                  <div className="flex gap-2">
                    <input value={customerQuery} onChange={(e) => setCustomerQuery(e.target.value)} className={input} placeholder="Customer name or phone" autoFocus />
                    <button onClick={() => { setPickingCustomer(false); setCustomerQuery(''); }} className="px-2 text-gray-400 hover:text-gray-600"><IconX size={16} /></button>
                  </div>
                  <div className="mt-2 max-h-52 overflow-y-auto divide-y divide-gray-100">
                    {customerMatches.length === 0 ? (
                      <p className="text-xs text-gray-500 py-2">No customers match. Add them under Customers.</p>
                    ) : customerMatches.map((c) => (
                      <button key={c.id} onClick={() => { setCustomer(c); setPickingCustomer(false); setCustomerQuery(''); }} className="w-full text-left py-2 px-1 hover:bg-gray-50">
                        <p className="text-sm text-gray-900">{c.name}</p>
                        <p className="text-xs text-gray-500 font-mono">{c.whatsappNumber}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-500">Walk-in customer</p>
                  {canSeeCustomers && (
                    <button onClick={() => setPickingCustomer(true)} className="text-sm font-medium text-[#D97706] hover:text-[#B45309]">Choose customer</button>
                  )}
                </div>
              )}
            </div>

            {/* Lines */}
            <div className="max-h-[42vh] overflow-y-auto divide-y divide-gray-100">
              {cart.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">Tap an item to add it</p>
              ) : cart.map((l, i) => (
                <div key={l.key} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{itemTitle(l.item)}</p>
                      {l.item.unitRef && <p className="text-xs text-gray-500 font-mono">{l.item.unitRef}</p>}
                    </div>
                    <span className="text-sm font-semibold text-gray-900 shrink-0">{priced ? money(priced.lines[i]!.total) : '—'}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    {l.item.pairId ? (
                      <span className="text-xs text-gray-500 w-[92px]">1 unit</span>
                    ) : (
                      <div className="flex items-center border border-gray-300 rounded-lg">
                        <button onClick={() => setQty(l.key, l.quantity - 1)} className="p-1.5 text-gray-500 hover:text-gray-900"><IconMinus size={14} /></button>
                        <input
                          value={l.quantity}
                          onChange={(e) => setQty(l.key, Number(e.target.value))}
                          inputMode="numeric"
                          className="w-10 text-center text-sm border-0 focus:outline-none"
                        />
                        <button onClick={() => setQty(l.key, l.quantity + 1)} className="p-1.5 text-gray-500 hover:text-gray-900"><IconPlus size={14} /></button>
                      </div>
                    )}
                    <label className="flex items-center gap-1 text-xs text-gray-500">
                      @
                      <input value={l.unitPrice} onChange={(e) => patch(l.key, { unitPrice: e.target.value })} inputMode="decimal" className="w-24 border border-gray-300 rounded-md px-2 py-1 text-sm text-gray-900" title="Price each" />
                    </label>
                    <label className="flex items-center gap-1 text-xs text-gray-500">
                      −
                      <input value={l.discount} onChange={(e) => patch(l.key, { discount: e.target.value })} inputMode="decimal" placeholder="disc." className="w-16 border border-gray-300 rounded-md px-2 py-1 text-sm text-gray-900" title="Discount on this line" />
                    </label>
                    <button onClick={() => setCart((c) => c.filter((x) => x.key !== l.key))} className="ml-auto p-1 text-gray-400 hover:text-red-600" title="Remove"><IconTrash size={16} /></button>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="p-4 border-t border-gray-200 space-y-1.5 text-sm">
              <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{money(priced?.subtotal ?? 0)}</span></div>
              <div className="flex justify-between items-center text-gray-600">
                <span>Discount on sale</span>
                <input value={orderDiscount} onChange={(e) => setOrderDiscount(e.target.value)} inputMode="decimal" placeholder={`${currencySymbol()} 0`} className="w-24 border border-gray-300 rounded-md px-2 py-1 text-sm text-right" />
              </div>
              {(priced?.discountTotal ?? 0) > 0 && (
                <div className="flex justify-between text-gray-600"><span>Total discounts</span><span>−{money(priced!.discountTotal)}</span></div>
              )}
              {(priced?.taxTotal ?? 0) > 0 && (
                <div className="flex justify-between text-gray-600">
                  <span>Tax{settings.taxMode === 'INCLUSIVE' ? ' (included)' : ''}</span><span>{money(priced!.taxTotal)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-gray-900 pt-1.5 border-t border-gray-100">
                <span>Total</span><span>{money(total)}</span>
              </div>
            </div>

            {/* Payment */}
            <div className="p-4 border-t border-gray-200 space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                {MANUAL_PAYMENT_METHODS.map((m) => (
                  <button key={m} onClick={() => setMethod(m)} className={`px-2 py-1.5 rounded-lg border text-xs ${method === m ? 'border-[#D97706] bg-amber-50 font-medium text-gray-900' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">{method === 'CASH' ? 'Cash received' : 'Amount paid'}</label>
                  <input value={tendered} onChange={(e) => setTendered(e.target.value)} inputMode="decimal" placeholder={String(total)} className={input} />
                </div>
                {method !== 'CASH' && (
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Reference</label>
                    <input value={reference} onChange={(e) => setReference(e.target.value)} className={input} placeholder="Optional" />
                  </div>
                )}
              </div>
              {change > 0 && <p className="text-sm text-gray-700">Change to give: <span className="font-semibold">{money(change)}</span></p>}
              {owed > 0 && total > 0 && (
                <p className={`text-sm ${customer ? 'text-amber-700' : 'text-red-600'}`}>
                  {money(owed)} will be owed{customer ? ` by ${customer.name}` : ' — choose a customer first'}
                </p>
              )}
              <button onClick={() => { setTendered('0'); }} className="text-xs text-gray-500 hover:text-gray-700 underline" disabled={!customer} title={customer ? '' : 'Choose a customer to sell on credit'}>
                Customer pays later
              </button>
              <input value={note} onChange={(e) => setNote(e.target.value)} className={input} placeholder="Note (optional)" />

              {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">{error}</div>}

              <button
                onClick={() => { void completeSale(); }}
                disabled={saving || !cart.length || !priced || (owed > 0 && !customer)}
                className="w-full bg-[#D97706] hover:bg-[#B45309] text-white font-medium py-3 rounded-lg disabled:opacity-50"
              >
                {saving ? 'Recording…' : cart.length ? `Complete sale · ${money(total)}` : 'Complete sale'}
              </button>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
