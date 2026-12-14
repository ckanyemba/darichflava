'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/Providers';
import { Qty } from '@/components/Menu';
import SignIn from '@/components/SignIn';
import { useStops } from '@/components/Stops';
import { api } from '@/lib/api';
import { day, rand, time } from '@/lib/format';

export default function Checkout() {
  const { user, lines, subtotal, config, menu, clearCart, refreshMenu, error: loadError } = useApp();
  const router = useRouter();
  const stop = useStops()?.[0];
  const [fulfilment, setFulfilment] = useState('pickup');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (loadError) return <div className="band"><p className="error" role="alert">{loadError}</p></div>;
  if (!menu || !config || user === undefined) return <div className="band"><p>Loading your order…</p></div>;
  if (!lines.length) {
    return <div className="band"><h1>Your order is empty</h1><Link className="button" href="/#menu">See the menu</Link></div>;
  }

  const fee = fulfilment === 'delivery' ? config.deliveryFeeCents : 0;

  const submit = async (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError('');
    try {
      await api('/orders', {
        method: 'POST',
        body: { ...form, fulfilment, items: lines.map((l) => ({ menuItem: l.id, qty: l.qty })) },
      });
      clearCart();
      router.push('/orders?placed=1');
    } catch (err) {
      setError(err.message);
      setBusy(false);
      refreshMenu().catch(() => {});
    }
  };

  return (
    <div className="band split">
      <section>
        <h1>Your order</h1>
        <ul className="lines">
          {lines.map((l) => (
            <li key={l.id}><span>{l.name}</span><Qty id={l.id} name={l.name} qty={l.qty} /><strong>{rand(l.qty * l.priceCents)}</strong></li>
          ))}
        </ul>
        <dl className="totals">
          <dt>Food</dt><dd>{rand(subtotal)}</dd>
          {fee > 0 && <><dt>Delivery</dt><dd>{rand(fee)}</dd></>}
          <dt className="big">Total</dt><dd className="big">{rand(subtotal + fee)}</dd>
        </dl>
        <p>You pay when you get your food.</p>
      </section>
      {!user ? <SignIn reason="We use your Google account so you can follow your order. Your cart is saved." /> : (
        <form className="panel" onSubmit={submit}>
          <fieldset className="choice">
            <legend>How do you want it?</legend>
            {[['pickup', 'Pick up'], ['delivery', 'Delivery']].map(([value, label]) => (
              <label key={value}><input type="radio" name="how" checked={fulfilment === value} onChange={() => setFulfilment(value)} />{label}</label>
            ))}
          </fieldset>
          {fulfilment === 'pickup' ? (
            <p className="notice">{stop
              ? `Next stop: ${stop.location}, ${day(stop.startsAt)}, ${time(stop.startsAt)} to ${time(stop.endsAt)}.`
              : 'No stop is announced yet. We will phone you with the pickup spot.'}</p>
          ) : (
            <label>Delivery address<textarea name="address" rows="2" required maxLength="300" autoComplete="street-address" /></label>
          )}
          <label>Name<input name="customerName" required maxLength="80" defaultValue={user.name} autoComplete="name" /></label>
          <label>Phone<input name="phone" type="tel" required placeholder="082 123 4567" autoComplete="tel" /></label>
          <label>Notes (optional)<textarea name="notes" rows="2" maxLength="500" placeholder="Allergies, extra sauce, gate code" /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button disabled={busy || !config.acceptingOrders}>
            {!config.acceptingOrders ? 'Kitchen is closed' : busy ? 'Sending…' : `Place order, ${rand(subtotal + fee)}`}
          </button>
        </form>
      )}
    </div>
  );
}
