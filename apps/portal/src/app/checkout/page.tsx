'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MdArrowBack } from 'react-icons/md';
import { OtpInput } from '@/components/OtpInput';
import { StorefrontHeader } from '@/components/StorefrontHeader';
import { useCart } from '@/lib/cart';
import { useTenantPublic } from '@/lib/tenant';
import { apiFetch, ApiError } from '@/lib/api';
import { formatPrice, previewPhone, storeCallingCode } from '@/lib/money';

type Stage = 'contact' | 'otp' | 'done';

interface OtpRequestResult {
  sent: boolean;
  phone: string;
  devOtp?: string;
}

interface OtpVerifyResult {
  token: string;
  buyer: { id: string; name: string; whatsappNumber: string; tenantId: string };
}

interface OrderResult {
  id: string;
  status: string;
  totalAmount: number;
  itemCount: number;
  paymentUrl?: string;
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const tenantSlug = searchParams.get('tenant') ?? '';
  const { items, total, count, clear } = useCart();
  const { schema, isSneakerMode, settings } = useTenantPublic(tenantSlug);
  const itemLabel = count !== 1
    ? (schema?.item_name_plural ?? 'Pairs').toLowerCase()
    : (schema?.item_name ?? 'Pair').toLowerCase();

  const [stage, setStage] = useState<Stage>('contact');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState('');
  const [orderId, setOrderId] = useState('');
  const [paymentUrl, setPaymentUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function requestOtp() {
    if (!phone.trim()) { setError('Enter your WhatsApp number'); return; }
    setError('');
    setLoading(true);
    try {
      const result = await apiFetch<OtpRequestResult>('/auth/buyer-otp-request', {
        method: 'POST',
        body: JSON.stringify({ tenantSlug, phone: phone.trim() }),
      });
      if (result.devOtp) setDevOtp(result.devOtp);
      setStage('otp');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send code. Try again.');
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp() {
    if (otp.length < 6) { setError('Enter the 6-digit code'); return; }
    setError('');
    setLoading(true);
    try {
      const verifyResult = await apiFetch<OtpVerifyResult>('/auth/buyer-otp-verify', {
        method: 'POST',
        body: JSON.stringify({ tenantSlug, phone: phone.trim(), otp }),
      });

      const orderResult = await apiFetch<OrderResult>('/orders', {
        method: 'POST',
        headers: { Authorization: `Bearer ${verifyResult.token}` },
        body: JSON.stringify({ pairIds: items.map((i) => i.pairId) }),
      });

      setOrderId(orderResult.id);
      if (orderResult.paymentUrl) setPaymentUrl(orderResult.paymentUrl);
      clear();
      setStage('done');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <StorefrontHeader tenantName="Checkout" tenantSlug={tenantSlug} productSchema={schema} />

      <main className="max-w-2xl mx-auto px-4 py-6">
        <Link href={`/cart?tenant=${tenantSlug}`} className="inline-flex items-center gap-1 text-sm text-gray-500 mb-6">
          <MdArrowBack className="text-base" /> Back to cart
        </Link>

        {stage === 'done' ? (
          <div className="text-center py-12 space-y-5">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-8 h-8 text-emerald-600"><polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 mb-1">Order placed!</h2>
              {orderId && (
                <p className="text-xs text-gray-400 font-mono">Ref: {orderId.slice(0, 8).toUpperCase()}</p>
              )}
            </div>

            {paymentUrl ? (
              <div className="bg-white rounded-2xl p-5 shadow-sm space-y-3">
                <p className="text-sm text-gray-600">
                  Complete your payment securely via Paystack. We&apos;ve also sent the link to your WhatsApp.
                </p>
                <a
                  href={paymentUrl}
                  className="block w-full bg-gray-900 hover:bg-gray-800 text-white font-bold py-4 rounded-2xl text-center transition-colors"
                >
                  Pay now
                </a>
              </div>
            ) : (
              <p className="text-gray-500 text-sm">
                You&apos;ll receive a WhatsApp confirmation shortly with your payment link.
              </p>
            )}

            <Link href={`/?tenant=${tenantSlug}`} className="inline-block text-sm text-gray-500 underline">
              Back to catalogue
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Order summary */}
            <div className="bg-white rounded-2xl p-4 shadow-sm">
              <p className="text-sm font-semibold text-gray-900 mb-3">{count} {itemLabel} · {formatPrice(total, settings)}</p>
              {items.map((item) => (
                <div key={item.pairId} className="flex justify-between py-1.5 text-sm border-t border-gray-50">
                  <span className="text-gray-600 line-clamp-1 max-w-[70%]">{item.name}{isSneakerMode ? ` · US ${item.sizeUs}` : ''}</span>
                  <span className="font-medium text-gray-900">{formatPrice(item.askingPrice, settings)}</span>
                </div>
              ))}
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">{error}</div>
            )}

            {stage === 'contact' && (
              <div className="bg-white rounded-2xl p-5 shadow-sm space-y-4">
                <div>
                  <h2 className="font-bold text-gray-900 mb-1">Your WhatsApp number</h2>
                  <p className="text-sm text-gray-500">We'll send your order confirmation and payment link here.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone number</label>
                  <div className="flex border border-gray-300 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-gray-900 focus-within:border-transparent">
                    <span className="px-3 py-3.5 bg-gray-50 text-gray-500 text-sm border-r border-gray-300 select-none">+{storeCallingCode(settings)}</span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="flex-1 px-3 py-3.5 text-sm focus:outline-none"
                      placeholder="Local number"
                    />
                  </div>
                  <p className="text-xs text-gray-400 mt-1.5">Outside this country? Type + and your country code first.</p>
                </div>
                <button
                  onClick={() => { void requestOtp(); }}
                  disabled={loading}
                  className="w-full bg-gray-900 hover:bg-gray-800 disabled:opacity-60 text-white font-bold py-4 rounded-2xl transition-colors"
                >
                  {loading ? 'Sending code…' : 'Send OTP'}
                </button>
              </div>
            )}

            {stage === 'otp' && (
              <div className="bg-white rounded-2xl p-5 shadow-sm space-y-5">
                <div className="text-center">
                  <h2 className="font-bold text-gray-900 mb-1">Enter verification code</h2>
                  <p className="text-sm text-gray-500">Sent to {previewPhone(phone, settings)}</p>
                  {devOtp && (
                    <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2 mt-2">
                      Dev mode — your code is <strong>{devOtp}</strong>
                    </p>
                  )}
                </div>
                <OtpInput value={otp} onChange={setOtp} />
                <button
                  onClick={() => { void verifyOtp(); }}
                  disabled={loading || otp.length < 6}
                  className="w-full bg-gray-900 hover:bg-gray-800 disabled:opacity-60 text-white font-bold py-4 rounded-2xl transition-colors"
                >
                  {loading ? 'Placing order…' : 'Place order'}
                </button>
                <button onClick={() => { setStage('contact'); setOtp(''); setDevOtp(''); }} className="w-full text-sm text-gray-500 py-2">
                  ← Change number
                </button>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
      <CheckoutContent />
    </Suspense>
  );
}
