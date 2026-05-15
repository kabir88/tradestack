'use client';

import { useEffect, useState } from 'react';
import { IconX, IconBrandWhatsapp, IconAdjustments, IconCheck } from '@tabler/icons-react';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/components/Toast';
import type { BuyerRow } from '@/lib/types';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

const TIER_CONFIG: Record<string, { label: string; cls: string }> = {
  REGULAR:   { label: 'Regular',   cls: 'bg-gray-100 text-gray-600' },
  WHOLESALE: { label: 'Wholesale', cls: 'bg-blue-50 text-blue-700' },
  VIP:       { label: 'VIP',       cls: 'bg-[#FEF3C7] text-[#92400E]' },
};

interface BuyerOrder {
  id: string;
  status: string;
  totalAmount: number;
  placedAt: string;
  paidAt: string | null;
}

interface BuyerDetail extends BuyerRow {
  orders?: BuyerOrder[];
}

interface Props {
  buyer: BuyerRow | null;
  onClose: () => void;
  onUpdated?: () => void;
}

export function BuyerSlideOver({ buyer, onClose, onUpdated }: Props) {
  const { success, error: toastError } = useToast();
  const [detail, setDetail] = useState<BuyerDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [editingCredit, setEditingCredit] = useState(false);
  const [creditInput, setCreditInput] = useState('');
  const [savingCredit, setSavingCredit] = useState(false);

  useEffect(() => {
    if (!buyer) { setDetail(null); return; }
    setLoadingDetail(true);
    api.get<BuyerDetail>(`/buyers/${buyer.id}`)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setLoadingDetail(false));
  }, [buyer?.id]);

  if (!buyer) return null;

  const current = detail ?? buyer;
  const tier = TIER_CONFIG[current.tier] ?? TIER_CONFIG['REGULAR']!;
  const initials = current.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const balance = current.currentBalance;
  const orders = detail?.orders ?? [];

  async function saveCredit() {
    const val = parseFloat(creditInput);
    if (isNaN(val) || val < 0) return;
    setSavingCredit(true);
    try {
      await api.patch(`/buyers/${buyer!.id}`, { creditLimit: val });
      success('Credit limit updated');
      setEditingCredit(false);
      onUpdated?.();
      // Refresh detail
      const updated = await api.get<BuyerDetail>(`/buyers/${buyer!.id}`);
      setDetail(updated);
    } catch (err) {
      toastError(err instanceof ApiError ? err.message : 'Failed to update');
    } finally {
      setSavingCredit(false);
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/20 z-40" onClick={onClose} />

      <div className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-[400px] bg-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#D97706] flex items-center justify-center shrink-0">
              <span className="text-white text-sm font-bold">{initials}</span>
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#111827]">{current.name}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${tier.cls}`}>
                  {tier.label}
                </span>
                {current.city && <span className="text-xs text-gray-400">{current.city}</span>}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 transition-colors">
            <IconX size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">

          {/* Contact */}
          <section>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Contact</p>
            <a
              href={`https://wa.me/${current.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-emerald-600 hover:text-emerald-700"
            >
              <IconBrandWhatsapp size={16} />
              <span className="font-mono text-xs">{current.whatsappNumber}</span>
            </a>
            {current.email && <p className="text-sm text-gray-600 mt-1">{current.email}</p>}
            {current.businessName && <p className="text-sm text-gray-600 mt-0.5">{current.businessName}</p>}
          </section>

          {/* Credit & balance */}
          <section>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Credit & balance</p>
            <div className="bg-gray-50 rounded-xl p-4 space-y-2">
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">Credit limit</span>
                {editingCredit ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-gray-400">₦</span>
                    <input
                      type="number"
                      value={creditInput}
                      onChange={(e) => setCreditInput(e.target.value)}
                      className="w-28 text-sm text-right border border-[#FCD34D] rounded px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-[#D97706]"
                      autoFocus
                    />
                    <button
                      onClick={() => { void saveCredit(); }}
                      disabled={savingCredit}
                      className="text-emerald-600 hover:text-emerald-700 disabled:opacity-50"
                    >
                      <IconCheck size={16} />
                    </button>
                    <button
                      onClick={() => setEditingCredit(false)}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      <IconX size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 group/credit">
                    <span className="font-medium text-gray-900">{formatNGN(current.creditLimit)}</span>
                    <button
                      onClick={() => { setCreditInput(String(current.creditLimit)); setEditingCredit(true); }}
                      className="text-gray-300 hover:text-[#D97706] opacity-0 group-hover/credit:opacity-100 transition-opacity"
                    >
                      <IconAdjustments size={13} />
                    </button>
                  </div>
                )}
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Balance owed</span>
                <span className={`font-medium ${balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                  {balance > 0 ? formatNGN(balance) : '₦0'}
                </span>
              </div>
              <div className="flex justify-between text-sm pt-1 border-t border-gray-200">
                <span className="text-gray-500">Total purchases</span>
                <span className="font-medium text-gray-900">{formatNGN(current.totalPurchases)}</span>
              </div>
            </div>
          </section>

          {/* Order history */}
          <section>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Order history</p>
            {loadingDetail ? (
              <div className="space-y-2">
                {[1,2,3].map((i) => <div key={i} className="h-10 bg-gray-100 rounded-xl animate-pulse" />)}
              </div>
            ) : orders.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">No orders yet</p>
            ) : (
              <div className="space-y-2">
                {orders.map((o) => (
                  <div key={o.id} className="flex items-center justify-between bg-gray-50 rounded-xl px-3 py-2.5">
                    <div>
                      <p className="text-xs font-mono text-gray-500">{o.id.slice(0, 8).toUpperCase()}</p>
                      <p className="text-xs text-gray-400">{formatDate(o.placedAt)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-gray-900">{formatNGN(o.totalAmount)}</p>
                      <span className={`text-xs font-medium ${
                        o.status === 'PAID' ? 'text-emerald-600' :
                        o.status === 'PENDING' ? 'text-[#D97706]' :
                        o.status === 'CANCELLED' ? 'text-red-500' :
                        'text-gray-500'
                      }`}>
                        {o.status.charAt(0) + o.status.slice(1).toLowerCase()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {current.notes && (
            <section>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Notes</p>
              <p className="text-sm text-gray-700">{current.notes}</p>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-gray-200 flex gap-3">
          <button
            onClick={() => { setCreditInput(String(current.creditLimit)); setEditingCredit(true); }}
            className="flex-1 flex items-center justify-center gap-2 border border-[#D97706] text-[#D97706] hover:bg-amber-50 text-sm font-medium py-2.5 rounded-md transition-colors"
          >
            <IconAdjustments size={16} />
            Adjust credit
          </button>
          <a
            href={`https://wa.me/${current.whatsappNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium py-2.5 rounded-md transition-colors"
          >
            <IconBrandWhatsapp size={16} />
            WhatsApp
          </a>
        </div>
      </div>
    </>
  );
}
