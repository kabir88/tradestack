'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { MdClose, MdDelete } from 'react-icons/md';
import { useCart } from '@/lib/cart';

function formatNGN(n: number) {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(n);
}

interface Props {
  open: boolean;
  onClose: () => void;
  tenantSlug: string;
}

export function CartDrawer({ open, onClose, tenantSlug }: Props) {
  const { items, total, remove, count } = useCart();

  // Lock body scroll when open
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      {/* Drawer */}
      <div className={`fixed top-0 right-0 h-full w-full max-w-sm bg-white z-50 flex flex-col shadow-2xl transition-transform duration-300 ${open ? 'translate-x-0' : 'translate-x-full'}`}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-bold text-gray-900">Cart ({count})</h2>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 transition-colors">
            <MdClose className="text-xl" />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {!items.length ? (
            <div className="text-center py-16 text-gray-400">
              <p className="text-4xl mb-3">🛒</p>
              <p className="text-sm">Your cart is empty</p>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.pairId} className="flex gap-3 items-center">
                <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                  {item.photoUrl ? (
                    <Image src={item.photoUrl} alt={item.name} fill className="object-cover" sizes="64px" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-2xl">👟</div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 leading-tight line-clamp-1">{item.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">US {item.sizeUs}</p>
                  <p className="text-sm font-bold text-gray-900 mt-1">{formatNGN(item.askingPrice)}</p>
                </div>
                <button
                  onClick={() => remove(item.pairId)}
                  className="p-2 text-gray-300 hover:text-red-500 transition-colors shrink-0"
                >
                  <MdDelete className="text-lg" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="px-5 py-5 border-t border-gray-100 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">{count} pair{count !== 1 ? 's' : ''}</span>
              <span className="font-bold text-gray-900 text-base">{formatNGN(total)}</span>
            </div>
            <Link
              href={`/checkout?tenant=${tenantSlug}`}
              onClick={onClose}
              className="block w-full bg-gray-900 hover:bg-gray-800 text-white text-center font-semibold py-4 rounded-2xl transition-colors"
            >
              Checkout
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
