'use client';

import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { CartItem } from '@/lib/types';
import { Icon } from './Icon';

type Store = {
  ready: boolean;
  items: CartItem[];
  count: number;
  subtotal: number;
  add: (item: Omit<CartItem, 'quantity'>, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  giftWrap: boolean;
  setGiftWrap: (v: boolean) => void;
  giftMessage: string;
  setGiftMessage: (v: string) => void;
  wishlist: string[];
  toggleWish: (slug: string) => void;
  notify: (text: string, href?: string) => void;
};

const Ctx = createContext<Store | null>(null);
const KEY = 'vv.store.v1';

function read<T>(fallback: T): T {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [giftWrap, setGiftWrap] = useState(true);
  const [giftMessage, setGiftMessage] = useState('');
  const [toast, setToast] = useState<{ text: string; href?: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const s = read({ items: [] as CartItem[], wishlist: [] as string[], giftWrap: true, giftMessage: '' });
    setItems(s.items);
    setWishlist(s.wishlist);
    setGiftWrap(s.giftWrap);
    setGiftMessage(s.giftMessage);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ items, wishlist, giftWrap, giftMessage }));
    } catch {
      /* opslag niet beschikbaar */
    }
  }, [ready, items, wishlist, giftWrap, giftMessage]);

  const notify = useCallback((text: string, href?: string) => {
    setToast({ text, href });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3600);
  }, []);

  const add = useCallback<Store['add']>((item, qty = 1) => {
    setItems((list) => {
      const found = list.find((i) => i.key === item.key);
      if (found) return list.map((i) => (i.key === item.key ? { ...i, quantity: Math.min(i.quantity + qty, 20) } : i));
      return [...list, { ...item, quantity: qty }];
    });
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setItems((list) => (qty <= 0 ? list.filter((i) => i.key !== key) : list.map((i) => (i.key === key ? { ...i, quantity: Math.min(qty, 20) } : i))));
  }, []);

  const remove = useCallback((key: string) => setItems((list) => list.filter((i) => i.key !== key)), []);
  const clear = useCallback(() => { setItems([]); setGiftMessage(''); }, []);
  const toggleWish = useCallback((slug: string) => {
    setWishlist((w) => (w.includes(slug) ? w.filter((s) => s !== slug) : [...w, slug]));
  }, []);

  const value = useMemo<Store>(() => ({
    ready, items,
    count: items.reduce((n, i) => n + i.quantity, 0),
    subtotal: items.reduce((n, i) => n + i.quantity * i.unit_price, 0),
    add, setQty, remove, clear, giftWrap, setGiftWrap, giftMessage, setGiftMessage, wishlist, toggleWish, notify,
  }), [ready, items, add, setQty, remove, clear, giftWrap, giftMessage, wishlist, toggleWish, notify]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-5">
        {toast && (
          <div className="fade-in pointer-events-auto flex items-center gap-[14px] bg-surface px-5 py-[18px] text-[15px] shadow-[0_20px_40px_-20px_rgba(0,0,0,.35)]">
            <Icon name="check" />
            <span>
              {toast.text}
              {toast.href && (
                <> · <Link href={toast.href} className="u-link">Bekijk</Link></>
              )}
            </span>
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore buiten StoreProvider');
  return s;
}
