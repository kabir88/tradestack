'use client';

import { useState } from 'react';
import { MdShoppingCart } from 'react-icons/md';
import { useCart } from '@/lib/cart';
import { CartDrawer } from './CartDrawer';

import type { TenantSchema } from '@/lib/types';

interface Props {
  tenantName: string;
  tenantSlug: string;
  productSchema?: TenantSchema | null;
}

export function StorefrontHeader({ tenantName, tenantSlug, productSchema }: Props) {
  const { count } = useCart();
  const [cartOpen, setCartOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 bg-white border-b border-gray-100">
        <div className="max-w-screen-lg mx-auto px-4 h-14 flex items-center justify-between">
          <div>
            <p className="font-bold text-gray-900 text-base leading-tight">{tenantName}</p>
            <p className="text-[10px] text-gray-400 leading-tight">Powered by KicksVault</p>
          </div>
          <button
            onClick={() => setCartOpen(true)}
            className="relative p-2 text-gray-700 hover:text-gray-900"
            aria-label="Open cart"
          >
            <MdShoppingCart className="text-2xl" />
            {count > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-[#D97706] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {count}
              </span>
            )}
          </button>
        </div>
      </header>
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} tenantSlug={tenantSlug} productSchema={productSchema} />
    </>
  );
}
