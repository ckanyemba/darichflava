'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from './Providers';
import { api } from '@/lib/api';
import { rand } from '@/lib/format';

export default function Header() {
  const { user, setUser, count, subtotal } = useApp();
  const path = usePathname();
  const link = (href, label) => <Link href={href} aria-current={path === href ? 'page' : undefined}>{label}</Link>;
  const signOut = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
  };

  return (
    <>
      <header className="top">
        <Link href="/" className="logo">da rich flava</Link>
        <nav aria-label="Main">
          <Link href="/#menu">Menu</Link>
          {link('/events', 'Events')}
          {link('/orders', 'My orders')}
          {user?.isAdmin && link('/kitchen', 'Kitchen')}
          {user && <button className="plain" onClick={signOut}>Sign out</button>}
        </nav>
      </header>
      {count > 0 && path !== '/checkout' && path !== '/kitchen' && (
        <Link href="/checkout" className="cartbar">
          <span>{count} {count === 1 ? 'item' : 'items'}</span>
          <strong>Check out {rand(subtotal)}</strong>
        </Link>
      )}
    </>
  );
}
