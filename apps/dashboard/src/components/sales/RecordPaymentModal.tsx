'use client';

import { useState } from 'react';
import { MdClose } from 'react-icons/md';
import { api, ApiError } from '@/lib/api';
import { currencySymbol, money } from '@/lib/money';
import { MANUAL_PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type PaymentMethod, type SaleDetail } from '@/lib/sales';

const input =
  'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#D97706] focus:border-transparent bg-white';

interface Props {
  orderId: string;
  orderLabel: string;
  balanceDue: number;
  onClose: () => void;
  onSaved: (order: SaleDetail) => void;
}

export function RecordPaymentModal({ orderId, orderLabel, balanceDue, onClose, onSaved }: Props) {
  const [amount, setAmount] = useState(String(balanceDue));
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const n = Number(amount);
  const valid = amount.trim() !== '' && Number.isFinite(n) && n > 0 && n <= balanceDue + 0.001;

  async function save() {
    setError('');
    if (!valid) { setError(`Enter an amount between 0 and ${money(balanceDue)}`); return; }
    setSaving(true);
    try {
      const order = await api.post<SaleDetail>(`/sales/${orderId}/payments`, {
        amount: n,
        method,
        reference: reference.trim() || null,
        note: note.trim() || null,
      });
      onSaved(order);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to record the payment');
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-base font-semibold text-gray-900">Record a payment</h2>
            <p className="text-xs text-gray-500">Order {orderLabel} · {money(balanceDue)} still owed</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400"><MdClose className="text-xl" /></button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Amount ({currencySymbol()})</label>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={input} autoFocus />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">How they paid</label>
            <div className="grid grid-cols-2 gap-2">
              {MANUAL_PAYMENT_METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`px-3 py-2 rounded-lg border text-sm ${method === m ? 'border-[#D97706] bg-amber-50 text-gray-900 font-medium' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                >
                  {PAYMENT_METHOD_LABELS[m]}
                </button>
              ))}
            </div>
          </div>
          {method !== 'CASH' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Reference</label>
              <input value={reference} onChange={(e) => setReference(e.target.value)} className={input} placeholder="Optional, e.g. transfer reference" />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Note</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} className={input} placeholder="Optional" />
          </div>

          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2.5">{error}</div>}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 text-sm font-medium border border-gray-300 rounded-lg hover:bg-gray-50">Cancel</button>
            <button type="button" onClick={() => { void save(); }} disabled={saving || !valid} className="flex-1 px-4 py-2.5 text-sm font-medium bg-[#D97706] hover:bg-[#B45309] text-white rounded-lg disabled:opacity-50">
              {saving ? 'Saving…' : 'Record payment'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
