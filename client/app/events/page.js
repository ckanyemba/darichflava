'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/components/Providers';
import SignIn from '@/components/SignIn';
import Stops from '@/components/Stops';
import { api } from '@/lib/api';
import { tomorrow } from '@/lib/format';

const TYPES = ['Wedding', 'Birthday', 'Corporate lunch', 'Market or festival', 'Funeral or memorial', 'Other'];

export default function Events() {
  const { user } = useApp();
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setState('busy');
    setError('');
    try {
      await api('/bookings', { method: 'POST', body: { ...form, guests: Number(form.guests) } });
      setState('sent');
    } catch (err) { setError(err.message); setState('idle'); }
  };

  return (
    <>
      <div className="band split">
        <section>
          <h1>Bring the truck to your function</h1>
          <p>Tell us when, where and how many people. We look at the date, then send a quote you can see under My orders. Nothing is booked until we confirm it with you.</p>
        </section>
        {user === undefined ? <p>Loading…</p>
          : !user ? <SignIn reason="Sign in so we can send your quote to the right person." />
          : state === 'sent' ? (
            <section className="panel" role="status">
              <h2>Request sent</h2>
              <p>We will get back to you with a quote.</p>
              <div className="row"><Link className="button" href="/orders">See my requests</Link>
                <button className="quiet" onClick={() => setState('idle')}>Send another</button></div>
            </section>
          ) : (
            <form className="panel" onSubmit={submit}>
              <label>Type of event<select name="eventType">{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
              <div className="pair">
                <label>Date<input name="date" type="date" min={tomorrow()} required /></label>
                <label>Guests<input name="guests" type="number" min="1" max="10000" required /></label>
              </div>
              <label>Where<input name="location" required maxLength="200" placeholder="Venue and suburb" /></label>
              <div className="pair">
                <label>Name<input name="contactName" required maxLength="80" defaultValue={user.name} autoComplete="name" /></label>
                <label>Phone<input name="phone" type="tel" required placeholder="082 123 4567" autoComplete="tel" /></label>
              </div>
              <label>Anything else (optional)<textarea name="details" rows="3" maxLength="1000" placeholder="Food ideas, halaal needs, serving times, power on site" /></label>
              {error && <p className="error" role="alert">{error}</p>}
              <button disabled={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Request a quote'}</button>
            </form>
          )}
      </div>
      <section className="band teal"><h2>Where we are next</h2><Stops /></section>
    </>
  );
}
