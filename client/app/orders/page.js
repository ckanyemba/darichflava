'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/components/Providers';
import SignIn from '@/components/SignIn';
import { api } from '@/lib/api';
import { day, rand, STATUS, time } from '@/lib/format';

export default function Orders() {
  const { user } = useApp();
  const [data, setData] = useState(null);
  const [placed, setPlaced] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [o, b] = await Promise.all([api('/orders/mine'), api('/bookings/mine')]);
      setData({ orders: o.orders, bookings: b.bookings });
      setError('');
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { setPlaced(new URLSearchParams(location.search).has('placed')); }, []);
  useEffect(() => {
    if (!user) { setData(null); return; }
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [user, load]);

  const cancel = async (id) => {
    try { await api(`/orders/${id}/cancel`, { method: 'POST' }); await load(); } catch (e) { await load(); setError(e.message); }
  };

  if (user === undefined) return <div className="band"><p>Loading…</p></div>;
  if (!user) return <div className="band"><SignIn reason="Sign in to see your orders and event requests." /></div>;

  return (
    <div className="band">
      <h1>My orders</h1>
      {placed && <p className="notice" role="status">Sent to the kitchen. This page updates as your order moves along.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {!data ? <p>Loading…</p> : (
        <>
          {!data.orders.length && <p>No orders yet. <Link href="/#menu">See the menu</Link></p>}
          <ul className="cards">
            {data.orders.map((o) => (
              <li key={o.id} className="panel">
                <div className="cardhead"><h3>{o.code}</h3><span className={`status ${o.status}`}>{STATUS[o.status]}</span></div>
                <p>{o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</p>
                <p>{o.fulfilment === 'delivery' ? `Delivery to ${o.address}` : 'Pick up'}. {day(o.createdAt)}, {time(o.createdAt)}</p>
                <div className="cardhead"><strong>{rand(o.totalCents)}</strong>
                  {o.status === 'received' && <button className="quiet" onClick={() => cancel(o.id)}>Cancel order</button>}</div>
              </li>
            ))}
          </ul>
          <h2>My events</h2>
          {!data.bookings.length && <p>No event requests yet. <Link href="/events">Book the truck</Link></p>}
          <ul className="cards">
            {data.bookings.map((b) => (
              <li key={b.id} className="panel">
                <div className="cardhead"><h3>{b.eventType}</h3><span className={`status ${b.status}`}>{STATUS[b.status]}</span></div>
                <p>{day(b.date)}, {b.guests} guests, {b.location}</p>
                {b.quoteCents != null && <strong>Quote: {rand(b.quoteCents)}</strong>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
