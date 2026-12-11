import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { auth, configured, db, getSession, onAuth } from './api';
import { Admin } from './admin';
import { Public } from './public';
import { Inauguration } from './inaugurate';
import { Logo, Spinner, Toasts, useToast } from './ui';

auth.consumeRecovery();
const path = () => location.hash.replace(/^#\/?/, '');
const navigate = (to) => { location.hash = to; };

function AuthCard({ title, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 to-blue-100 p-4">
      <div className="card w-full max-w-sm p-6"><a href="#/" className="mb-4 block"><img src="logo.png" alt="Foundation logo, 2026" width="1536" height="1130" className="w-full rounded-xl" /></a>
        <h1 className="mb-4 text-center text-lg font-semibold">{title}</h1>
        {!configured && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">The database is not connected yet. Add your Supabase URL and anon key to <code>config.js</code> (see the README).</p>}
        {children}
      </div>
    </div>
  );
}

function Login() {
  const toast = useToast();
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true);
    try {
      if (forgot) { await auth.sendReset(email); toast('If that account exists, a reset link has been emailed.'); setForgot(false); }
      else { await auth.signIn(email, password); navigate('/admin/dashboard'); }
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }
  return (
    <AuthCard title={forgot ? 'Reset password' : 'Sign in'}>
      <form onSubmit={submit} className="space-y-3">
        <div><label className="label" htmlFor="email">Email</label><input id="email" type="email" required className="input" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        {!forgot && <div><label className="label" htmlFor="password">Password</label><input id="password" type="password" required className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></div>}
        <button className="btn w-full justify-center" disabled={busy || !configured}>{busy ? 'Please wait…' : forgot ? 'Email me a reset link' : 'Login'}</button>
      </form>
      <button className="mt-3 w-full text-center text-sm text-blue-600" onClick={() => setForgot(!forgot)}>{forgot ? 'Back to login' : 'Forgot password?'}</button>
    </AuthCard>
  );
}

function ResetPassword() {
  const toast = useToast();
  const [pw, setPw] = useState('');
  return (
    <AuthCard title="Choose a new password">
      {!getSession() ? <p className="text-center text-sm text-slate-500">This reset link is not valid any more. <a className="text-blue-600 underline" href="#/login">Request a new one.</a></p> : (
        <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); try { await auth.updatePassword(pw); toast('Password updated.'); navigate('/admin/dashboard'); } catch (err) { toast(err.message, 'error'); } }}>
          <input type="password" className="input" aria-label="New password" placeholder="New password (min 8)" minLength="8" required value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="btn w-full justify-center">Save password</button>
        </form>
      )}
    </AuthCard>
  );
}

function App() {
  const [route, setRoute] = useState(path());
  const [session, setSession] = useState(getSession());
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { const f = () => { setRoute(path()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => onAuth(setSession), []);
  const uid = session?.access_token;
  useEffect(() => {
    if (!session) { setUser(null); return; }
    let live = true;
    // the role always comes from the database, never from the browser
    db.rpc('my_role').then(async (role) => {
      const token = JSON.parse(atob(session.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      const [p] = await db.list('profiles', { id: `eq.${token.sub}` });
      if (live) { setError(p && role ? '' : 'Your account has no profile. Ask an administrator.'); setUser(p || null); }
    }).catch((e) => { if (!live) return; if (e.status === 401) auth.signOut(); else setError(e.message); });
    return () => { live = false; };
  }, [uid]);

  if (route === 'login') return <Login />;
  if (route === 'reset-password') return <ResetPassword />;
  if (route === 'admin' || route.startsWith('admin/')) {
    if (!session) return <Login />;
    if (error) return <AuthCard title="Could not open the dashboard"><p className="mb-3 text-center text-sm text-red-600">{error}</p><button className="btn w-full justify-center" onClick={() => { setError(''); auth.signOut(); navigate('/login'); }}>Logout</button></AuthCard>;
    if (!user) return <Spinner />;
    return <Admin user={user} route={route.split('/')[1]} navigate={navigate} />;
  }
  return <Inauguration><Public page={route} /></Inauguration>;
}

createRoot(document.getElementById('root')).render(<Toasts><App /></Toasts>);
