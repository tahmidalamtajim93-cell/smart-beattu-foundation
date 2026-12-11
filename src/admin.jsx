import React, { useState } from 'react';
import { FiGrid, FiUsers, FiHeart, FiDollarSign, FiCreditCard, FiFolder, FiCalendar, FiUserCheck, FiBell, FiBarChart2, FiSettings, FiMenu, FiLogOut, FiGlobe, FiPlus, FiDownload, FiPrinter, FiUser, FiImage, FiAward, FiLink } from 'react-icons/fi';
import { auth, db } from './api';
import { access } from './entities';
import { CrudPage } from './crud';
import { downloadCSV, downloadPDF } from './export';
import { Badge, Empty, ErrorBox, Logo, Spinner, day, label, money, today, useLoad, useToast } from './ui';

const NAV = [['dashboard', 'Dashboard', FiGrid], ['profile', 'My membership', FiUser], ['members', 'Members', FiUsers], ['donors', 'Donors', FiHeart], ['donations', 'Donations', FiDollarSign], ['expenses', 'Expenses', FiCreditCard], ['projects', 'Projects', FiFolder], ['events', 'Events', FiCalendar], ['volunteers', 'Volunteers', FiUserCheck], ['notices', 'Notices', FiBell], ['gallery', 'Gallery', FiImage], ['leaders', 'Committee', FiAward], ['links', 'Links', FiLink], ['reports', 'Reports', FiBarChart2], ['settings', 'Settings', FiSettings]];
const sum = (rows) => rows.reduce((s, r) => s + Number(r.amount), 0);

function Chart({ months }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...months.flatMap((m) => [m.in, m.out]));
  const h = months[hover ?? months.length - 1];
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-4 text-sm">
        <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-emerald-500" />Donations</span>
        <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-blue-600" />Expenses</span>
        <span className="ml-auto text-slate-500">{h.name}: <b className="text-emerald-700">{money(h.in)}</b> in · <b className="text-blue-700">{money(h.out)}</b> out</span>
      </div>
      <div className="flex h-52 items-end gap-1 sm:gap-3">
        {months.map((m, i) => (
          <button key={m.key} className={`flex h-full flex-1 flex-col justify-end rounded-lg ${hover === i ? 'bg-slate-100' : ''}`} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => setHover(i)} aria-label={`${m.name}: donations ${money(m.in)}, expenses ${money(m.out)}`}>
            <span className="flex flex-1 items-end justify-center gap-0.5">
              <span className="w-1/3 rounded-t bg-emerald-500" style={{ height: `${(m.in / max) * 100}%` }} />
              <span className="w-1/3 rounded-t bg-blue-600" style={{ height: `${(m.out / max) * 100}%` }} />
            </span>
            <span className="pt-1 text-center text-[10px] text-slate-400 sm:text-xs">{m.short}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Dashboard({ role, go }) {
  const full = role !== 'accountant';
  const { data, loading, error, reload } = useLoad(async () => {
    const [stats, donations, expenses, donors, logs] = await Promise.all([
      db.rpc('dashboard_stats'),
      db.all('donations', { order: 'donation_date.desc,created_at.desc' }),
      db.all('expenses', { order: 'expense_date.desc,created_at.desc' }),
      db.all('donors', { select: 'id,name' }),
      full ? db.list('activity_logs', { order: 'id.desc', limit: 8 }) : [],
    ]);
    return { stats, donations, expenses, donors: new Map(donors.map((d) => [d.id, d.name])), logs };
  }, []);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} retry={reload} />;
  const { stats: s, donations, expenses, donors, logs } = data;
  const now = new Date();
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { key, short: d.toLocaleString('en', { month: 'short' }), name: d.toLocaleString('en', { month: 'long', year: 'numeric' }), in: sum(donations.filter((x) => x.donation_date.startsWith(key))), out: sum(expenses.filter((x) => x.expense_date.startsWith(key))) };
  });
  const cards = [
    full && ['Total Members', s.total_members, FiUsers], full && ['Active Members', s.active_members, FiUserCheck],
    ['Total Donations', money(s.total_donations), FiHeart], ['Total Expenses', money(s.total_expenses), FiCreditCard],
    ['Available Balance', money(s.balance), FiDollarSign],
    full && ['Total Projects', s.total_projects, FiFolder], full && ['Completed Projects', s.completed_projects, FiFolder], full && ['Upcoming Events', s.upcoming_events, FiCalendar],
  ].filter(Boolean);
  const recent = [...donations.map((d) => ({ id: d.id, date: d.donation_date, text: donors.get(d.donor_id), amount: Number(d.amount) })), ...expenses.map((e) => ({ id: e.id, date: e.expense_date, text: e.description, amount: -Number(e.amount) }))]
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  const quick = [['members', 'Add member'], ['donations', 'Add donation'], ['expenses', 'Add expense'], ['projects', 'New project'], ['notices', 'Publish notice']].filter(([p]) => access[role].includes(p));
  const byGroup = (rows, key) => Object.entries(rows.reduce((a, r) => ((a[r[key]] = (a[r[key]] || 0) + Number(r.amount)), a), {})).sort((a, b) => b[1] - a[1]);
  const Overview = ({ title, rows, total, color }) => (
    <div className="card p-4"><h2 className="mb-3 font-semibold">{title}</h2>
      {!rows.length ? <p className="text-sm text-slate-400">No records yet.</p> : rows.map(([k, v]) => (
        <div key={k} className="mb-2 text-sm"><div className="flex justify-between"><span>{label(k)}</span><b>{money(v)}</b></div><div className="h-1.5 rounded-full bg-slate-100"><div className={`h-1.5 rounded-full ${color}`} style={{ width: `${(v / total) * 100}%` }} /></div></div>
      ))}
    </div>
  );
  return (
    <div className="space-y-4">
      <h1 className="h1">Dashboard</h1>
      <div className="flex flex-wrap gap-2">{quick.map(([p, t]) => <button key={p} className="btn-ghost" onClick={() => go(p, true)}><FiPlus />{t}</button>)}</div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([t, v, I]) => <div key={t} className="card p-4"><div className="flex items-center justify-between gap-2 text-sm text-slate-500">{t}<I className="shrink-0 text-emerald-600" /></div><div className="mt-1 break-words text-xl font-bold sm:text-2xl">{v}</div></div>)}
      </div>
      <div className="card p-4"><h2 className="mb-3 font-semibold">Monthly statistics (last 12 months)</h2><Chart months={months} /></div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Overview title="Donations by payment method" rows={byGroup(donations, 'payment_method')} total={s.total_donations} color="bg-emerald-500" />
        <Overview title="Expenses by category" rows={byGroup(expenses, 'category')} total={s.total_expenses} color="bg-blue-600" />
        <div className="card p-4"><h2 className="mb-2 font-semibold">Recent transactions</h2>
          {!recent.length ? <Empty text="No transactions yet." /> : <ul className="divide-y divide-slate-100 text-sm">{recent.map((r) => <li key={r.id} className="flex justify-between gap-3 py-2"><span className="min-w-0 truncate">{r.text}<span className="block text-xs text-slate-400">{day(r.date)}</span></span><b className={r.amount > 0 ? 'text-emerald-700' : 'text-red-600'}>{r.amount > 0 ? '+' : '−'}{money(Math.abs(r.amount))}</b></li>)}</ul>}
        </div>
        {full && <div className="card p-4"><h2 className="mb-2 font-semibold">Recent activities</h2>
          {!logs.length ? <Empty text="No activity yet." /> : <ul className="divide-y divide-slate-100 text-sm">{logs.map((l) => <li key={l.id} className="py-2">{label({ insert: 'added', update: 'updated', delete: 'deleted' }[l.action])} in {l.entity}: <b>{l.label}</b><span className="block text-xs text-slate-400">{new Date(l.created_at).toLocaleString('en-GB')}</span></li>)}</ul>}
        </div>}
      </div>
    </div>
  );
}

const REPORTS = {
  members: ['Member report', 'members', 'joining_date', ['Member ID', 'Name', 'Phone', 'Address', 'Joined', 'Status'], (r) => [r.member_code, r.full_name, r.phone, r.address, r.joining_date, label(r.status)]],
  donations: ['Donation report', 'donations', 'donation_date', ['Date', 'Donor', 'Category', 'Method', 'Reference', 'Amount'], (r, n) => [r.donation_date, n.get(r.donor_id), r.category, label(r.payment_method), r.reference, Number(r.amount).toFixed(2)]],
  expenses: ['Expense report', 'expenses', 'expense_date', ['Date', 'Category', 'Description', 'Responsible', 'Amount'], (r) => [r.expense_date, r.category, r.description, r.responsible_person, Number(r.amount).toFixed(2)]],
  projects: ['Project report', 'projects', 'start_date', ['Project', 'Status', 'Start', 'End', 'Progress %', 'Budget'], (r) => [r.name, label(r.status), r.start_date, r.end_date, r.progress, Number(r.budget).toFixed(2)]],
  statement: ['Financial statement'], monthly: ['Monthly report'], annual: ['Annual report'],
};

async function buildReport(type, from, to) {
  const inRange = (d) => (!from || (d && d >= from)) && (!to || (d && d <= to));
  const [title, table, field, head, map] = REPORTS[type];
  const donorMap = async () => new Map((await db.all('donors', { select: 'id,name', order: 'id' })).map((d) => [d.id, d.name]));
  if (table) {
    const rows = (await db.all(table, { order: `${field}.asc.nullslast,id.asc` })).filter((r) => inRange(r[field]));
    const names = table === 'donations' ? await donorMap() : null;
    const summary = [['Records', rows.length]];
    if (rows[0]?.amount !== undefined) summary.push(['Total (BDT)', sum(rows).toFixed(2)]);
    return { title, head, rows: rows.map((r) => map(r, names).map((v) => v ?? '')), summary };
  }
  const [dn, ex, names] = [await db.all('donations', { order: 'id' }), await db.all('expenses', { order: 'id' }), await donorMap()];
  if (type === 'statement') {
    const opening = from ? sum(dn.filter((r) => r.donation_date < from)) - sum(ex.filter((r) => r.expense_date < from)) : 0;
    const items = [...dn.filter((r) => inRange(r.donation_date)).map((r) => [r.donation_date, `Donation: ${names.get(r.donor_id)} (${r.category})`, Number(r.amount), 0]),
      ...ex.filter((r) => inRange(r.expense_date)).map((r) => [r.expense_date, `Expense: ${r.description}`, 0, Number(r.amount)])].sort((a, b) => a[0].localeCompare(b[0]));
    let bal = opening;
    const rows = items.map(([d, t, i, o]) => { bal += i - o; return [d, t, i ? i.toFixed(2) : '', o ? o.toFixed(2) : '', bal.toFixed(2)]; });
    const inc = items.reduce((s, x) => s + x[2], 0), out = items.reduce((s, x) => s + x[3], 0);
    return { title, head: ['Date', 'Particulars', 'Received', 'Spent', 'Balance'], rows, summary: [['Opening balance (BDT)', opening.toFixed(2)], ['Total received', inc.toFixed(2)], ['Total spent', out.toFixed(2)], ['Closing balance', (opening + inc - out).toFixed(2)]] };
  }
  const len = type === 'monthly' ? 7 : 4;
  const keys = [...new Set([...dn.filter((r) => inRange(r.donation_date)).map((r) => r.donation_date.slice(0, len)), ...ex.filter((r) => inRange(r.expense_date)).map((r) => r.expense_date.slice(0, len))])].sort();
  let ti = 0, to_ = 0;
  const rows = keys.map((k) => {
    const i = sum(dn.filter((r) => r.donation_date.startsWith(k) && inRange(r.donation_date))), o = sum(ex.filter((r) => r.expense_date.startsWith(k) && inRange(r.expense_date)));
    ti += i; to_ += o;
    return [k, i.toFixed(2), o.toFixed(2), (i - o).toFixed(2)];
  });
  return { title, head: [type === 'monthly' ? 'Month' : 'Year', 'Donations', 'Expenses', 'Net'], rows, summary: [['Total donations (BDT)', ti.toFixed(2)], ['Total expenses', to_.toFixed(2)], ['Net', (ti - to_).toFixed(2)]] };
}

function Reports({ role }) {
  const toast = useToast();
  const types = role === 'accountant' ? ['donations', 'expenses', 'statement', 'monthly', 'annual'] : Object.keys(REPORTS);
  const [type, setType] = useState(types[0]);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useLoad(() => buildReport(type, from, to), [type, from, to]);
  const needle = q.trim().toLowerCase();
  const rows = data ? data.rows.filter((r) => !needle || r.join(' ').toLowerCase().includes(needle)) : [];
  const period = `Period: ${from ? day(from) : 'beginning'} to ${to ? day(to) : day(today())}${needle ? ` · search: "${q.trim()}" (totals cover the whole period)` : ''}`;
  const name = `smart-beattu-${type}-${today()}`;
  return (
    <div className="space-y-4">
      <h1 className="h1">Reports</h1>
      <div className="card no-print flex flex-wrap items-end gap-3 p-4">
        <div><label className="label" htmlFor="rt">Report</label><select id="rt" className="input" value={type} onChange={(e) => setType(e.target.value)}>{types.map((t) => <option key={t} value={t}>{REPORTS[t][0]}</option>)}</select></div>
        <div><label className="label" htmlFor="rf">From</label><input id="rf" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="label" htmlFor="rto">To</label><input id="rto" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <div className="min-w-44 flex-1"><label className="label" htmlFor="rq">Search</label><input id="rq" className="input" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn" disabled={!data || loading} onClick={() => downloadPDF(name, data.title, period, data.head, rows, data.summary).catch((e) => toast(e.message, 'error'))}><FiDownload />PDF</button>
        <button className="btn-ghost" disabled={!data || loading} onClick={() => downloadCSV(name, data.head, rows)}><FiDownload />CSV</button>
        <button className="btn-ghost" disabled={!data || loading} onClick={() => print()}><FiPrinter />Print</button>
      </div>
      {error ? <ErrorBox error={error} retry={reload} /> : loading || !data ? <Spinner /> : (
        <div className="card print-area p-4">
          <h2 className="text-lg font-bold">Smart BeatTU Foundation — {data.title}</h2>
          <p className="mb-3 text-sm text-slate-500">{period}</p>
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="bg-emerald-50"><tr>{data.head.map((h) => <th key={h} className="px-3 py-2">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-3 py-2">{c}</td>)}</tr>)}</tbody>
          </table></div>
          {!rows.length && <Empty text="No records for this selection." />}
          <div className="mt-3 border-t border-slate-200 pt-3 text-sm">{data.summary.map(([k, v]) => <p key={k}>{k}: <b>{v}</b></p>)}</div>
        </div>
      )}
    </div>
  );
}

function MyMembership({ user }) {
  const { data, loading, error, reload } = useLoad(() => db.list('members', { email: `ilike.${user.email.replace(/([\\%_*])/g, '\\$1')}` }), [user.id]);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} retry={reload} />;
  return (
    <div className="space-y-4"><h1 className="h1">My membership</h1>
      {!data.length ? <div className="card"><Empty text="No member record is linked to your email yet. Please contact an administrator." /></div> : data.map((m) => (
        <div key={m.id} className="card grid gap-3 p-5 sm:grid-cols-2">
          {[['Member ID', m.member_code], ['Name', m.full_name], ['Phone', m.phone], ['Address', m.address], ['Joined', day(m.joining_date)]].map(([k, v]) => <div key={k}><p className="label">{k}</p><p>{v || '—'}</p></div>)}
          <div><p className="label">Status</p><Badge value={m.status} /></div>
        </div>
      ))}
    </div>
  );
}

function Settings({ user }) {
  const toast = useToast();
  const admin = ['super_admin', 'admin'].includes(user.role);
  const [pw, setPw] = useState('');
  const { data, loading, error, reload } = useLoad(async () => ({
    info: (await db.list('settings', { id: 'eq.1' }))[0],
    users: admin ? await db.all('profiles', { order: 'created_at.asc' }) : [],
  }), []);
  const run = async (fn, ok) => { try { await fn(); toast(ok); return true; } catch (e) { toast(e.message, 'error'); return false; } };
  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} retry={reload} />;
  return (
    <div className="space-y-4"><h1 className="h1">Settings</h1>
      <div className="card p-5"><h2 className="font-semibold">Account</h2><p className="mb-3 text-sm text-slate-500">{user.email} · {label(user.role)}</p>
        <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run(() => auth.updatePassword(pw), 'Password changed.')) setPw(''); }}>
          <input type="password" className="input max-w-xs" placeholder="New password (min 8)" aria-label="New password" minLength="8" required value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="btn">Change password</button>
        </form>
      </div>
      {admin && <form className="card grid gap-3 p-5 sm:grid-cols-2" onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        run(() => db.update('settings', 1, Object.fromEntries(f)), 'Website information saved.');
      }}>
        <h2 className="font-semibold sm:col-span-2">Public website information</h2>
        {[['about', 'About the foundation', true], ['mission', 'Mission', true], ['phone', 'Contact phone'], ['email', 'Contact email'], ['address', 'Address', true], ['reg_no', 'Registration number']].map(([k, l, area]) => (
          <div key={k} className={area ? 'sm:col-span-2' : ''}><label className="label" htmlFor={k}>{l}</label>
            {area ? <textarea id={k} name={k} rows="3" className="input" defaultValue={data.info[k] || ''} /> : <input id={k} name={k} className="input" defaultValue={data.info[k] || ''} />}</div>
        ))}
        <div className="sm:col-span-2"><button className="btn">Save information</button></div>
      </form>}
      {admin && <div className="card p-5"><h2 className="mb-1 font-semibold">Users and roles</h2>
        <p className="mb-3 text-sm text-slate-500">Create accounts in Supabase › Authentication › Users. {user.role === 'super_admin' ? 'Assign each role here.' : 'Only a Super Admin can change roles.'}</p>
        <ul className="divide-y divide-slate-100">{data.users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="break-all">{u.email}</span>
            <select className="input w-auto" aria-label={`Role of ${u.email}`} disabled={user.role !== 'super_admin' || u.id === user.id} value={u.role} onChange={async (e) => { if (await run(() => db.update('profiles', u.id, { role: e.target.value }), 'Role updated.')) reload(); }}>
              {Object.keys(access).map((r) => <option key={r} value={r}>{label(r)}</option>)}
            </select>
          </li>
        ))}</ul>
      </div>}
    </div>
  );
}

export function Admin({ user, route, navigate }) {
  const [open, setOpen] = useState(false);
  const [openNew, setOpenNew] = useState(false);
  const allowed = access[user.role];
  const page = allowed.includes(route) ? route : allowed[0];
  const go = (p, add = false) => { setOpenNew(add); setOpen(false); navigate('/admin/' + p); };
  const pages = { dashboard: <Dashboard role={user.role} go={go} />, profile: <MyMembership user={user} />, reports: <Reports role={user.role} />, settings: <Settings user={user} /> };
  return (
    <div className="admin min-h-screen bg-slate-50">
      {open && <div className="no-print fixed inset-0 z-30 bg-slate-900/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-300 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : 'invisible -translate-x-full lg:visible'}`}>
        <div className="border-b border-white/10 p-4"><Logo light /></div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {NAV.filter(([k]) => allowed.includes(k)).map(([k, t, I]) => (
            <button key={k} onClick={() => go(k)} aria-current={page === k ? 'page' : undefined} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${page === k ? 'bg-gradient-to-r from-emerald-600 to-blue-600 text-white' : 'hover:bg-white/10'}`}><I />{t}</button>
          ))}
        </nav>
      </aside>
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-3">
          <button className="icon-btn lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><FiMenu /></button>
          <span className="min-w-0 flex-1 truncate text-sm text-slate-500">{user.full_name || user.email} <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">{label(user.role)}</span></span>
          <a className="btn-ghost" href="#/"><FiGlobe /><span className="hidden sm:inline">Website</span></a>
          <button className="btn-ghost" onClick={async () => { await auth.signOut(); navigate('/login'); }}><FiLogOut /><span className="hidden sm:inline">Logout</span></button>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6">{pages[page] || <CrudPage key={page + openNew} table={page} openNew={openNew} />}</main>
      </div>
    </div>
  );
}
