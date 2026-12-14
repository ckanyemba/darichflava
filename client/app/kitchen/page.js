'use client';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/components/Providers';
import SignIn from '@/components/SignIn';
import { api } from '@/lib/api';
import { day, fromJoburgInput, rand, REFUND, STATUS, time, toCents } from '@/lib/format';

const NEXT = {
  pickup: { received: ['preparing', 'Start cooking'], preparing: ['ready', 'Mark ready'], ready: ['completed', 'Collected'] },
  delivery: { received: ['preparing', 'Start cooking'], preparing: ['on_the_way', 'Send out'], on_the_way: ['completed', 'Delivered'] },
};

// Loads a list, optionally on a timer, and reloads it after every change.
function useList(path, key, pollMs) {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { setList((await api(path))[key]); setError(''); } catch (e) { setError(e.message); }
  }, [path, key]);
  useEffect(() => {
    load();
    if (!pollMs) return;
    const timer = setInterval(load, pollMs);
    return () => clearInterval(timer);
  }, [load, pollMs]);
  const change = async (url, options) => {
    let failed = '';
    try { await api(url, options); } catch (e) { failed = e.message; }
    await load();
    if (failed) setError(failed);
    return !failed;
  };
  return { list, change, message: error ? <p className="error" role="alert">{error}</p> : !list && <p>Loading…</p> };
}

function Orders() {
  const { list, change, message } = useList('/orders', 'orders', 10000);
  const move = (o, status) => change(`/orders/${o.id}/status`, { method: 'PATCH', body: { status } });
  return (
    <>
      {message}
      {list?.length === 0 && <p>No orders yet. New ones appear here on their own.</p>}
      <ul className="cards">
        {list?.map((o) => {
          const next = NEXT[o.fulfilment][o.status];
          return (
            <li key={o.id} className={`panel ${next || o.paymentStatus === 'refund_due' ? '' : 'done'}`}>
              <div className="cardhead"><h3>{o.code}</h3><span className={`status ${o.status}`}>{STATUS[o.status]}</span></div>
              <ul className="dishes">{o.items.map((i) => <li key={i.menuItem}><strong>{i.qty} ×</strong> {i.name}</li>)}</ul>
              {o.notes && <p className="notice">{o.notes}</p>}
              <p>{o.fulfilment === 'delivery' ? `Deliver to ${o.address}, ${o.deliveryArea ?? ''}` : 'Pick up'}<br />
                {o.customerName}, <a href={`tel:${o.phone}`}>{o.phone}</a><br />{day(o.createdAt)}, {time(o.createdAt)}</p>
              <strong>{rand(o.totalCents)}{o.paymentStatus === 'paid' && ' paid'}</strong>
              {o.paymentStatus === 'refund_due' ? (
                <div className="row">
                  <span>Refund not done yet</span>
                  <button onClick={() => change(`/orders/${o.id}/refund`, { method: 'POST' })}>Refund now</button>
                </div>
              ) : REFUND[o.paymentStatus] && <p>{REFUND[o.paymentStatus]}</p>}
              {next && (
                <div className="row">
                  <button onClick={() => move(o, next[0])}>{next[1]}</button>
                  <button className="quiet" onClick={() => confirm(`Cancel order ${o.code} and refund ${rand(o.totalCents)}?`) && move(o, 'cancelled')}>Cancel</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Events() {
  const { list, change, message } = useList('/bookings', 'bookings');
  const save = (e, b) => {
    e.preventDefault();
    const { status, quote } = Object.fromEntries(new FormData(e.currentTarget));
    change(`/bookings/${b.id}`, { method: 'PATCH', body: { status, ...(quote && { quoteCents: toCents(quote) }) } });
  };
  return (
    <>
      {message}
      {list?.length === 0 && <p>No event requests yet.</p>}
      <ul className="cards">
        {list?.map((b) => (
          <li key={b.id} className="panel">
            <div className="cardhead"><h3>{b.eventType}</h3><span className={`status ${b.status}`}>{STATUS[b.status]}</span></div>
            <p><strong>{day(b.date)} {b.date.slice(0, 4)}, {b.guests} guests</strong><br />{b.location}<br />
              {b.contactName}, <a href={`tel:${b.phone}`}>{b.phone}</a><br /><a href={`mailto:${b.email}`}>{b.email}</a></p>
            {b.details && <p className="notice">{b.details}</p>}
            <form onSubmit={(e) => save(e, b)}>
              <div className="pair">
                <label>Quote (R)<input name="quote" type="number" min="0" step="0.01" defaultValue={b.quoteCents != null ? b.quoteCents / 100 : ''} /></label>
                <label>Status<select name="status" defaultValue={b.status}>
                  {['new', 'quoted', 'confirmed', 'declined'].map((s) => <option key={s} value={s}>{STATUS[s]}</option>)}</select></label>
              </div>
              <button>Save</button>
            </form>
          </li>
        ))}
      </ul>
    </>
  );
}

function MenuForm({ item, onSave, onDelete }) {
  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const { price, available, ...rest } = Object.fromEntries(new FormData(form));
    const ok = await onSave({ ...rest, priceCents: toCents(price), available: available === 'on' });
    if (ok && !item) form.reset();
  };
  return (
    <form className="panel" onSubmit={submit}>
      <label>Name<input name="name" required maxLength="80" defaultValue={item?.name} /></label>
      <label>Description<textarea name="description" rows="2" maxLength="300" defaultValue={item?.description} /></label>
      <div className="pair">
        <label>Price (R)<input name="price" type="number" min="0" step="0.01" required defaultValue={item && item.priceCents / 100} /></label>
        <label>Section<select name="category" defaultValue={item?.category}>{['Mains', 'Sides', 'Drinks'].map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <label className="check"><input type="checkbox" name="available" defaultChecked={item?.available ?? true} />On sale</label>
      <div className="row"><button>{item ? 'Save' : 'Add to menu'}</button>
        {item && <button type="button" className="quiet" onClick={onDelete}>Delete</button>}</div>
    </form>
  );
}

function MenuAdmin() {
  const { refreshMenu } = useApp();
  const { list, change, message } = useList('/menu', 'items');
  const save = async (...args) => { const ok = await change(...args); refreshMenu().catch(() => {}); return ok; };
  return (
    <>
      {message}
      <div className="cards">
        <MenuForm onSave={(body) => save('/menu', { method: 'POST', body })} />
        {list?.map((m) => (
          <MenuForm key={m.id} item={m} onSave={(body) => save(`/menu/${m.id}`, { method: 'PUT', body })}
            onDelete={() => confirm(`Delete ${m.name}?`) && save(`/menu/${m.id}`, { method: 'DELETE' })} />
        ))}
      </div>
    </>
  );
}

function StopsAdmin() {
  const { list, change, message } = useList('/stops', 'stops');
  const add = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const { date, from, to, ...rest } = Object.fromEntries(new FormData(form));
    // A finish time at or before the start means the stop runs past midnight.
    const endDate = to > from ? date : new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10);
    const body = { ...rest, startsAt: fromJoburgInput(`${date}T${from}`), endsAt: fromJoburgInput(`${endDate}T${to}`) };
    if (await change('/stops', { method: 'POST', body })) form.reset();
  };
  return (
    <>
      {message}
      <div className="cards">
        <form className="panel" onSubmit={add}>
          <label>What<input name="title" required maxLength="100" placeholder="Friday night market" /></label>
          <label>Where<input name="location" required maxLength="200" /></label>
          <label>Date<input name="date" type="date" required /></label>
          <div className="pair">
            <label>From<input name="from" type="time" required /></label>
            <label>To<input name="to" type="time" required /></label>
          </div>
          <button>Add stop</button>
        </form>
        {list?.map((s) => (
          <div key={s.id} className="panel">
            <h3>{s.title}</h3>
            <p>{s.location}<br />{day(s.startsAt)}, {time(s.startsAt)} to {time(s.endsAt)}</p>
            <button className="quiet" onClick={() => confirm(`Remove ${s.title}?`) && change(`/stops/${s.id}`, { method: 'DELETE' })}>Remove</button>
          </div>
        ))}
      </div>
    </>
  );
}

function Settings() {
  const { config, setConfig } = useApp();
  const [message, setMessage] = useState('');
  if (!config) return null;
  const save = async (body) => {
    try { const s = await api('/settings', { method: 'PATCH', body }); setConfig((c) => ({ ...c, ...s })); setMessage('Saved'); }
    catch (e) { setMessage(e.message); }
  };
  return (
    <form className="settings" onSubmit={(e) => { e.preventDefault(); save({ deliveryFeeCents: toCents(new FormData(e.currentTarget).get('fee')) }); }}>
      <label className="check"><input type="checkbox" checked={config.acceptingOrders} onChange={(e) => save({ acceptingOrders: e.target.checked })} />Taking online orders</label>
      <label className="inline">Delivery fee (R)<input name="fee" type="number" min="0" step="0.01" required defaultValue={config.deliveryFeeCents / 100} /></label>
      <button className="quiet">Save fee</button>
      <span role="status">{message}</span>
    </form>
  );
}

const TABS = { Orders, Events, Menu: MenuAdmin, 'Truck stops': StopsAdmin };

export default function Kitchen() {
  const { user } = useApp();
  const [tab, setTab] = useState('Orders');
  if (user === undefined) return <div className="band"><p>Loading…</p></div>;
  if (!user) return <div className="band"><SignIn reason="Sign in with the kitchen's Google account." /></div>;
  if (!user.isAdmin) return <div className="band"><h1>Kitchen only</h1><p>This account does not have kitchen access.</p></div>;
  const Tab = TABS[tab];
  return (
    <div className="band">
      <h1>Kitchen</h1>
      <Settings />
      <div className="tabs">
        {Object.keys(TABS).map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
      </div>
      <Tab />
    </div>
  );
}
