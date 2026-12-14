'use client';
import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { useApp } from './Providers';
import { api } from '@/lib/api';

export default function SignIn({ reason }) {
  const { config, setUser, refreshMenu } = useApp();
  const box = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  const finish = async (path, body) => {
    setError('');
    try {
      const { user } = await api(path, { method: 'POST', body });
      setUser(user);
      refreshMenu().catch(() => {}); // admins also see hidden items
    } catch (e) { setError(e.message); }
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  const clientId = config?.googleClientId;
  useEffect(() => {
    if (!ready || !clientId || !box.current) return;
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: ({ credential }) => finishRef.current('/auth/google', { credential }),
    });
    window.google.accounts.id.renderButton(box.current, { theme: 'filled_black', size: 'large', text: 'continue_with' });
  }, [ready, clientId]);

  return (
    <section className="panel signin">
      <h2>Sign in to continue</h2>
      <p>{reason}</p>
      {clientId && (
        <>
          <Script src="https://accounts.google.com/gsi/client" onReady={() => setReady(true)}
            onError={() => setError('Google sign-in could not load. Check your connection or ad blocker.')} />
          <div ref={box} className="gbutton" />
        </>
      )}
      {config?.devLogin && (
        <div className="row">
          <button onClick={() => finish('/auth/dev', { role: 'customer' })}>Dev: customer</button>
          <button className="quiet" onClick={() => finish('/auth/dev', { role: 'admin' })}>Dev: kitchen</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
