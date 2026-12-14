'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const CART_KEY = 'drf_cart';

export default function Providers({ children }) {
  const [config, setConfig] = useState(null);
  const [user, setUser] = useState(undefined); // undefined = still loading
  const [menu, setMenu] = useState(null);
  const [error, setError] = useState('');
  const [cart, setCart] = useState({});

  const refreshMenu = useCallback(() => api('/menu').then((r) => setMenu(r.items)), []);

  useEffect(() => {
    try { setCart(JSON.parse(localStorage.getItem(CART_KEY)) ?? {}); } catch { /* unreadable cart: start empty */ }
    Promise.all([
      api('/config').then(setConfig),
      api('/me').then((r) => setUser(r.user)),
      refreshMenu(),
    ]).catch((e) => { setError(e.message); setUser((u) => u ?? null); });
  }, [refreshMenu]);

  const saveCart = useCallback((update) => setCart((old) => {
    const next = update(old);
    try { localStorage.setItem(CART_KEY, JSON.stringify(next)); } catch { /* storage blocked: cart lasts for this visit */ }
    return next;
  }), []);

  const setQty = useCallback((id, qty) => saveCart(({ [id]: _old, ...rest }) => (
    qty > 0 ? { ...rest, [id]: Math.min(qty, 50) } : rest
  )), [saveCart]);
  const clearCart = useCallback(() => saveCart(() => ({})), [saveCart]);

  const value = useMemo(() => {
    const lines = (menu ?? []).filter((m) => m.available && cart[m.id]).map((m) => ({ ...m, qty: cart[m.id] }));
    return {
      config, setConfig, user, setUser, menu, refreshMenu, error, cart, setQty, clearCart, lines,
      count: lines.reduce((n, l) => n + l.qty, 0),
      subtotal: lines.reduce((n, l) => n + l.qty * l.priceCents, 0),
    };
  }, [config, user, menu, refreshMenu, error, cart, setQty, clearCart]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
