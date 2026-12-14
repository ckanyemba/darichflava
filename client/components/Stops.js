'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { day, time } from '@/lib/format';

export function useStops() {
  const [stops, setStops] = useState(null);
  useEffect(() => { api('/stops').then((r) => setStops(r.stops)).catch(() => setStops([])); }, []);
  return stops;
}

export default function Stops() {
  const stops = useStops();
  if (!stops) return <p>Loading stops…</p>;
  if (!stops.length) return <p>No stops announced yet. Check back soon, or book the truck yourself.</p>;
  return (
    <ul className="stops">
      {stops.map((s) => (
        <li key={s.id}>
          <strong>{day(s.startsAt)}</strong>
          <span>{time(s.startsAt)} to {time(s.endsAt)}</span>
          <span className="place">{s.location}</span>
          <span>{s.title}</span>
        </li>
      ))}
    </ul>
  );
}
