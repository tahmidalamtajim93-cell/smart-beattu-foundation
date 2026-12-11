import React, { useEffect, useState } from 'react';
import { configured, db } from './api';
import { Spinner } from './ui';

// Opening ceremony: shown on the public site until someone presses the button once.
export function Inauguration({ children }) {
  const [state, setState] = useState(configured ? 'loading' : 'open'); // loading | waiting | celebrating | open
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!configured) return;
    db.list('settings', { id: 'eq.1' })
      .then(([s]) => setState(s && s.launched_at === null ? 'waiting' : 'open'))
      .catch(() => setState('open')); // never lock visitors out because of a network error
  }, []);
  async function press() {
    setBusy(true); setError('');
    try { await db.rpc('inaugurate'); setState('celebrating'); }
    catch (e) { setError(e.message); }
    setBusy(false);
  }
  if (state === 'loading') return <Spinner />;
  if (state === 'open') return children;
  const colors = ['#f5a800', '#22a52a', '#1256c4', '#ef4444', '#ffffff'];
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-800 via-teal-800 to-blue-900 p-4 text-center text-white">
      {state === 'celebrating' && Array.from({ length: 90 }, (_, i) => (
        <i key={i} className="confetti" style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 15) * 0.15}s`, animationDuration: `${2.5 + (i % 7) * 0.3}s` }} />
      ))}
      <img src="logo.png" alt="Britti O Foundation logo, 2026" width="1536" height="1130" className="relative w-full max-w-xl rounded-3xl bg-white p-3 shadow-2xl" />
      {state === 'waiting' ? (
        <>
          <p className="mt-6 text-lg text-emerald-50">ওয়েবসাইটের শুভ উদ্বোধন</p>
          <button className="mt-3 cursor-pointer rounded-full bg-amber-400 px-10 py-4 text-2xl font-bold text-slate-900 shadow-xl transition hover:scale-105 disabled:opacity-60" disabled={busy} onClick={press}>উদ্বোধন করুন</button>
          {error && <p className="mt-3 rounded-lg bg-red-600 px-3 py-2 text-sm">{error}</p>}
        </>
      ) : (
        <div className="relative" role="status">
          <h1 className="mt-6 text-3xl font-bold sm:text-5xl">শুভ উদ্বোধন!</h1>
          <p className="mt-2 text-emerald-50">আমাদের ওয়েবসাইট এখন সবার জন্য উন্মুক্ত।</p>
          <button className="mt-4 cursor-pointer rounded-full bg-white px-8 py-3 font-semibold text-emerald-800" onClick={() => setState('open')}>ওয়েবসাইটে প্রবেশ করুন</button>
        </div>
      )}
    </div>
  );
}
