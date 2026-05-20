'use client';

import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MdDelete, MdArrowBack } from 'react-icons/md';
import { useCart } from '@/lib/cart';
import { useTenantPublic } from '@/lib/tenant';
import { StorefrontHeader } from '@/components/StorefrontHeader';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}

function CartContent() {
  const searchParams = useSearchParams();
  const tenantSlug = searchParams.get('tenant') ?? '';
  const { items, total, remove, count } = useCart();
  const { schema, isSneakerMode } = useTenantPublic(tenantSlug);
  const itemLabel = count !== 1
    ? (schema?.item_name_plural ?? 'Pairs').toLowerCase()
    : (schema?.item_name ?? 'Pair').toLowerCase();

  return (
    <div className="min-h-screen bg-gray-50">
      <StorefrontHeader tenantName="Your Cart" tenantSlug={tenantSlug} productSchema={schema} />

      <main className="max-w-screen-sm mx-auto px-4 py-5 pb-32">
        <Link
          href={`/?tenant=${tenantSlug}`}
          className="inline-flex items-center gap-1 text-sm text-gray-500 mb-5"
        >
          <MdArrowBack className="text-base" /> Continue shopping
        </Link>

        {!items.length ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="w-8 h-8 text-gray-400"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
            </div>
            <p className="text-gray-600 font-medium">Your cart is empty</p>
            <Link href={`/?tenant=${tenantSlug}`} className="mt-4 inline-block text-sm underline text-gray-900">
              Browse the catalogue
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.pairId} className="bg-white rounded-2xl p-4 flex gap-4 items-center shadow-sm">
                <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                  {item.photoUrl ? (
                    <Image src={item.photoUrl} alt={item.name} fill className="object-cover" sizes="64px" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gray-100">
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 text-gray-300"><path d="M4 18h12a4 4 0 0 0 4-4v-1a4 4 0 0 0-4-4H8l-4 5v4z"/><path d="M8 9V7a3 3 0 0 1 6 0v2"/></svg>
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 leading-tight line-clamp-2">{item.name}</p>
                  {isSneakerMode && <p className="text-xs text-gray-400 mt-0.5">US {item.sizeUs}</p>}
                  <p className="text-sm font-bold text-gray-900 mt-1">{formatNGN(item.askingPrice)}</p>
                </div>
                <button onClick={() => remove(item.pairId)} className="p-2 text-gray-300 hover:text-red-500 transition-colors">
                  <MdDelete className="text-xl" />
                </button>
              </div>
            ))}
          </div>
        )}
      </main>

      {items.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100">
          <div className="max-w-screen-sm mx-auto px-4 py-3">
            <div className="flex justify-between text-sm mb-3">
              <span className="text-gray-500">{count} {itemLabel}</span>
              <span className="font-bold text-gray-900 text-base">{formatNGN(total)}</span>
            </div>
            <Link
              href={`/checkout?tenant=${tenantSlug}`}
              className="block w-full bg-gray-900 hover:bg-gray-800 text-white text-center font-bold py-4 rounded-2xl transition-colors"
            >
              Checkout
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CartPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50" />}>
      <CartContent />
    </Suspense>
  );
}
