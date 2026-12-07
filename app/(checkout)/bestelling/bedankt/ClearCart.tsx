'use client';

import { useEffect } from 'react';
import { useStore } from '@/components/StoreProvider';

export function ClearCart() {
  const { ready, clear } = useStore();
  useEffect(() => {
    if (!ready) return;
    clear();
    try { sessionStorage.removeItem('vv.checkout.v1'); } catch { /* */ }
  }, [ready, clear]);
  return null;
}
