'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import type { CartItem } from './types';

const CART_KEY = 'kv_cart';

interface CartContextValue {
  items: CartItem[];
  count: number;
  total: number;
  add: (item: CartItem) => void;
  remove: (pairId: string) => void;
  clear: () => void;
  contains: (pairId: string) => boolean;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) ?? '[]') as CartItem[];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    setItems(loadCart());
  }, []);

  const save = useCallback((next: CartItem[]) => {
    setItems(next);
    localStorage.setItem(CART_KEY, JSON.stringify(next));
  }, []);

  const add = useCallback(
    (item: CartItem) => {
      setItems((prev) => {
        if (prev.some((i) => i.pairId === item.pairId)) return prev;
        const next = [...prev, item];
        localStorage.setItem(CART_KEY, JSON.stringify(next));
        return next;
      });
    },
    [],
  );

  const remove = useCallback(
    (pairId: string) => save(items.filter((i) => i.pairId !== pairId)),
    [items, save],
  );

  const clear = useCallback(() => save([]), [save]);

  const contains = useCallback((pairId: string) => items.some((i) => i.pairId === pairId), [items]);

  const total = items.reduce((sum, i) => sum + i.askingPrice, 0);

  return (
    <CartContext.Provider value={{ items, count: items.length, total, add, remove, clear, contains }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be inside CartProvider');
  return ctx;
}
