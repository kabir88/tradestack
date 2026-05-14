'use client';

import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MdDelete, MdArrowBack } from 'react-icons/md';
import { useCart } from '@/lib/cart';
import { StorefrontHeader } from '@/components/StorefrontHeader';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}

function CartContent() {
  const searchParams = useSearchParams();
  const tenantSlug = searchParams.get('tenant') ?? '';
  const { items, total, remove, count } = useCart();

  return (
    <div className="min-h-screen bg-gray-50">
      <StorefrontHeader tenantName="Your Cart" tenantSlug={tenantSlug} />

      <main className="max-w-2xl mx-auto px-4 py-5 pb-32">
        <Link
          href={`/?tenant=${tenantSlug}`}
          className="inline-flex items-center gap-1 text-sm text-gray-500 mb-5"
        >
          <MdArrowBack className="text-base" /> Continue shopping
        </Link>

        {!items.length ? (
          <div className="text-center py-20">
            <p className="text-5xl mb-4">🛒</p>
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
                    <div className="w-full h-full flex items-center justify-center text-2xl">👟</div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 leading-tight line-clamp-2">{item.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">US {item.sizeUs}</p>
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
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-4 py-3 max-w-2xl mx-auto">
          <div className="flex justify-between text-sm mb-3">
            <span className="text-gray-500">{count} pair{count !== 1 ? 's' : ''}</span>
            <span className="font-bold text-gray-900 text-base">{formatNGN(total)}</span>
          </div>
          <Link
            href={`/checkout?tenant=${tenantSlug}`}
            className="block w-full bg-gray-900 hover:bg-gray-800 text-white text-center font-bold py-4 rounded-2xl transition-colors"
          >
            Checkout
          </Link>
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
