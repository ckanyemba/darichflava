'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/components/Providers';
import { Qty } from '@/components/Menu';
import SignIn from '@/components/SignIn';
import { useStops } from '@/components/Stops';
import { api } from '@/lib/api';
import { day, rand, time } from '@/lib/format';

export default function Checkout() {
  const { user, lines, subtotal, config, menu, refreshMenu, error: loadError } = useApp();
  const stop = useStops()?.[0];
  const [fulfilment, setFulfilment] = useState('pickup');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const result = new URLSearchParams(location.search).get('payment');
    if (result === 'cancelled') setError('Payment cancelled. Your cart is still here.');
    if (result === 'failed') setError('The payment did not go through. Please try again.');
    // Coming back with the browser's Back button can restore the page mid-submit.
    const restore = (e) => e.persisted && setBusy(false);
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, []);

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
      const order = await api('/orders', {
        method: 'POST',
        body: { ...form, fulfilment, items: lines.map((l) => ({ menuItem: l.id, qty: l.qty })) },
      });
      window.location.assign(order.payUrl); // the cart is cleared once payment is confirmed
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
        <p>You pay by card on Yoco's secure page. We start cooking once it is paid.</p>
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
            <>
              <p className="notice">We only deliver in the {config.deliveryArea}. Anywhere else, please choose pick up.</p>
              <label>Street address<textarea name="address" rows="2" required maxLength="300" autoComplete="street-address" placeholder="Building, street and number" /></label>
              <label className="check"><input type="checkbox" name="deliveryArea" value={config.deliveryArea} required />This address is in the {config.deliveryArea}</label>
            </>
          )}
          <label>Name<input name="customerName" required maxLength="80" defaultValue={user.name} autoComplete="name" /></label>
          <label>Phone<input name="phone" type="tel" required placeholder="082 123 4567" autoComplete="tel" /></label>
          <label>Notes (optional)<textarea name="notes" rows="2" maxLength="500" placeholder="Allergies, extra sauce, gate code" /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button disabled={busy || !config.acceptingOrders}>
            {!config.acceptingOrders ? 'Kitchen is closed' : busy ? 'Opening payment…' : `Pay ${rand(subtotal + fee)}`}
          </button>
        </form>
      )}
    </div>
  );
}
