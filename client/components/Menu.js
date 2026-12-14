'use client';
import { useApp } from './Providers';
import { rand } from '@/lib/format';

export function Qty({ id, name, qty }) {
  const { setQty } = useApp();
  if (!qty) return <button onClick={() => setQty(id, 1)} aria-label={`Add ${name}`}>Add</button>;
  return (
    <div className="qty">
      <button onClick={() => setQty(id, qty - 1)} aria-label={`One less ${name}`}>−</button>
      <output aria-label={`${name} quantity`}>{qty}</output>
      <button onClick={() => setQty(id, qty + 1)} aria-label={`One more ${name}`}>+</button>
    </div>
  );
}

export default function Menu() {
  const { menu, cart, config, error } = useApp();
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!menu) return <p>Loading the menu…</p>;
  const items = menu.filter((m) => m.available);
  if (!items.length) return <p>The menu is being updated. Please check back shortly.</p>;
  return (
    <>
      {config && !config.acceptingOrders && <p className="notice">The kitchen is closed for online orders right now.</p>}
      {['Mains', 'Sides', 'Drinks'].map((category) => {
        const group = items.filter((m) => m.category === category);
        return group.length > 0 && (
          <section key={category} className="menugroup">
            <h3>{category}</h3>
            <ul>
              {group.map((m) => (
                <li key={m.id}>
                  <div><h4>{m.name}</h4><p>{m.description}</p></div>
                  <strong>{rand(m.priceCents)}</strong>
                  <Qty id={m.id} name={m.name} qty={cart[m.id]} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
