'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/components/Providers';
import SignIn from '@/components/SignIn';
import { api } from '@/lib/api';
import { day, rand, REFUND, STATUS, time } from '@/lib/format';

export default function Orders() {
  const { user, clearCart } = useApp();
  const [data, setData] = useState(null);
  const [placed, setPlaced] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [o, b] = await Promise.all([api('/orders/mine'), api('/bookings/mine')]);
      setData({ orders: o.orders, bookings: b.bookings });
      setError('');
    } catch (e) { setError(e.message); }
  }, []);

  useEffect(() => { setPlaced(new URLSearchParams(location.search).get('placed')); }, []);
  const placedOrder = data?.orders.find((o) => o.id === placed);
  const paid = placedOrder?.paymentStatus === 'paid';
  useEffect(() => {
    if (!paid) return;
    clearCart();
    window.history.replaceState(null, '', '/orders'); // so a later refresh cannot empty a new cart
  }, [paid, clearCart]);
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
      {placedOrder && (paid || placedOrder.status === 'awaiting_payment') && (
        <p className="notice" role="status">{paid
          ? 'Payment received, and your order is with the kitchen. This page updates as it moves along.'
          : 'Waiting for Yoco to confirm your payment. This page checks again every few seconds.'}</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {!data ? <p>Loading…</p> : (
        <>
          {!data.orders.length && <p>No orders yet. <Link href="/#menu">See the menu</Link></p>}
          <ul className="cards">
            {data.orders.map((o) => (
              <li key={o.id} className="panel">
                <div className="cardhead"><h3>{o.code}</h3><span className={`status ${o.status}`}>{STATUS[o.status]}</span></div>
                <p>{o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</p>
                <p>{o.fulfilment === 'delivery' ? `Delivery to ${o.address}, ${o.deliveryArea ?? ''}` : 'Pick up'}. {day(o.createdAt)}, {time(o.createdAt)}</p>
                <div className="cardhead"><strong>{rand(o.totalCents)}</strong>
                  <div className="row">
                    {o.status === 'awaiting_payment' && o.payUrl && <a className="button" href={o.payUrl}>Pay now</a>}
                    {['awaiting_payment', 'received'].includes(o.status) && <button className="quiet" onClick={() => cancel(o.id)}>Cancel order</button>}
                    {REFUND[o.paymentStatus] && <span>{REFUND[o.paymentStatus]}</span>}
                  </div></div>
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
