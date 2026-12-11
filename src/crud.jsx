import React, { useEffect, useMemo, useState } from 'react';
import { FiPlus, FiSearch, FiEdit2, FiTrash2, FiEye, FiCreditCard, FiPrinter, FiPaperclip } from 'react-icons/fi';
import { db, storage } from './api';
import { entities } from './entities';
import { Badge, Confirm, Empty, ErrorBox, Logo, Modal, Pager, Spinner, day, label, money, today, useLoad, useToast } from './ui';

const SIZE = 10;
const allFields = Object.values(entities).flatMap((e) => e.fields);
const columnLabel = (cfg, k) => (k === 'member_code' ? 'Member ID' : (cfg.fields.find((f) => f.k === k) || allFields.find((f) => f.k === k))?.l.replace(' (৳)', '').replace(' (%)', '') || label(k));

export function display(cfg, row, k, refs) {
  const f = cfg.fields.find((x) => x.k === k);
  const v = row[k];
  if (f?.type === 'ref') return refs[f.ref]?.get(v) || '—';
  if (f?.type === 'money') return money(v);
  if (f?.type === 'date') return day(v);
  if (f?.type === 'check') return v ? 'Yes' : 'No';
  if (f?.type === 'select') return v ? label(v) : '—';
  if (k === 'progress') return `${v}%`;
  return v === null || v === undefined || v === '' ? '—' : v;
}

export async function loadRefs(fields) {
  const refs = {};
  await Promise.all(fields.filter((f) => f.type === 'ref').map(async (f) => {
    const rows = await db.all(f.ref, { select: `id,${f.refName}`, order: `${f.refName}.asc` });
    refs[f.ref] = new Map(rows.map((r) => [r.id, r[f.refName]]));
  }));
  return refs;
}

function Field({ f, value, onChange, refs, file, onFile }) {
  const common = { id: f.k, required: f.req, className: 'input', value: value ?? '', onChange: (e) => onChange(e.target.value) };
  let input;
  if (f.type === 'textarea') input = <textarea rows="3" {...common} />;
  else if (f.type === 'select') input = <select {...common}><option value="">Select…</option>{f.options.map((o) => <option key={o} value={o}>{label(o)}</option>)}</select>;
  else if (f.type === 'ref') input = <select {...common}><option value="">{f.req ? 'Select…' : 'None'}</option>{[...(refs[f.ref] || [])].map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>;
  else if (f.type === 'check') return <label className="flex items-center gap-2 sm:col-span-2"><input type="checkbox" id={f.k} className="size-4 accent-emerald-600" checked={!!value} onChange={(e) => onChange(e.target.checked)} />{f.l}</label>;
  else if (f.type === 'file') input = (
    <div>
      <input id={f.k} type="file" accept={f.accept} className="input" onChange={(e) => onFile(e.target.files[0])} />
      {value && !file && <div className="mt-1 flex gap-3 text-xs text-slate-500">A file is attached. <button type="button" className="text-red-600 underline" onClick={() => onChange(null)}>Remove file</button></div>}
    </div>
  );
  else if (f.type === 'suggest') input = <><input list={f.k + '-list'} {...common} /><datalist id={f.k + '-list'}>{f.options.map((o) => <option key={o} value={o} />)}</datalist></>;
  else if (f.type === 'money') input = <input type="number" step="0.01" min={f.min ?? 0.01} max="9999999999" {...common} />;
  else input = <input type={f.type || 'text'} min={f.min} max={f.max} {...common} />;
  return (
    <div className={f.type === 'textarea' || f.type === 'file' ? 'sm:col-span-2' : ''}>
      <label className="label" htmlFor={f.k}>{f.l}{f.req && <span className="text-red-500"> *</span>}</label>
      {input}
      {f.hint && <p className="mt-1 text-xs text-slate-400">{f.hint}</p>}
    </div>
  );
}

function Form({ cfg, table, row, refs, onDone, onClose }) {
  const toast = useToast();
  const [values, set] = useState(() => Object.fromEntries(cfg.fields.map((f) => [f.k, row?.[f.k] ?? (row ? '' : f.today ? today() : f.def ?? '')])));
  const [files, setFiles] = useState({});
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const uploaded = [];
    try {
      const body = {};
      for (const f of cfg.fields) {
        let v = values[f.k];
        if (f.type === 'file' && files[f.k]) { v = await storage.upload(f.bucket, f.folder, files[f.k]); uploaded.push([f.bucket, v]); }
        if (typeof v === 'string') v = v.trim();
        if (v === '' || v === undefined) v = null;
        if (v === null && f.req && f.type === 'file') throw new Error(`Please choose a file for ${f.l}.`);
        if (v === null && f.req) throw new Error(`${f.l} is required.`);
        body[f.k] = v;
      }
      if (body.start_date && body.end_date && body.end_date < body.start_date) throw new Error('End date cannot be before start date.');
      row ? await db.update(table, row.id, body) : await db.insert(table, body);
      // delete replaced files only after the record was saved
      for (const f of cfg.fields) if (f.type === 'file' && row?.[f.k] && row[f.k] !== body[f.k]) storage.remove(f.bucket, row[f.k]).catch(() => {});
      toast(`${cfg.one} ${row ? 'updated' : 'added'}.`);
      onDone();
    } catch (err) {
      uploaded.forEach(([b, p]) => storage.remove(b, p).catch(() => {}));
      toast(err.message, 'error');
      setBusy(false);
    }
  }
  return (
    <Modal wide title={`${row ? 'Edit' : 'Add'} ${cfg.one.toLowerCase()}`} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {cfg.fields.map((f) => (
          <Field key={f.k} f={f} value={values[f.k]} refs={refs} file={files[f.k]}
            onChange={(v) => set((s) => ({ ...s, [f.k]: v }))} onFile={(x) => setFiles((s) => ({ ...s, [f.k]: x }))} />
        ))}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function FileView({ f, path }) {
  const toast = useToast();
  const isImage = /\.(png|jpe?g|webp)$/i.test(path);
  const { data: url, error } = useLoad(async () => (f.bucket === 'media' ? storage.publicUrl(path) : storage.signedUrl(path)), [path]);
  if (error) return <span className="text-red-600">{error}</span>;
  if (!url) return <span>Loading…</span>;
  return isImage ? <img src={url} alt={f.l} className="max-h-48 rounded-lg" onError={() => toast('Could not load the file.', 'error')} />
    : <a className="inline-flex items-center gap-1 text-blue-600 underline" href={url} target="_blank" rel="noreferrer"><FiPaperclip />Open attachment</a>;
}

function Children({ cfg, parent }) {
  const c = cfg.children;
  const toast = useToast();
  const [values, set] = useState({});
  const [confirm, setConfirm] = useState(null);
  const { data, loading, error, reload } = useLoad(async () => ({
    rows: await db.all(c.table, { [c.fk]: `eq.${parent.id}`, order: 'created_at.asc' }),
    refs: await loadRefs(c.fields),
  }), [parent.id]);
  async function add(e) {
    e.preventDefault();
    try { await db.insert(c.table, { ...values, [c.fk]: parent.id }); set({}); reload(); toast('Added.'); }
    catch (err) { toast(err.message, 'error'); }
  }
  return (
    <section className="mt-5 border-t border-slate-100 pt-4">
      <h3 className="mb-2 font-semibold">{c.title}{data && ` (${data.rows.length})`}</h3>
      {error && <ErrorBox error={error} retry={reload} />}
      {loading && !data ? <Spinner /> : data && (
        <>
          <ul className="mb-3 divide-y divide-slate-100">
            {data.rows.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <span>{c.fields.map((f) => (f.type === 'ref' ? data.refs[f.ref].get(r[f.k]) : r[f.k])).filter(Boolean).join(' · ')}</span>
                <button className="icon-btn text-red-600" aria-label="Remove" onClick={() => setConfirm(r)}><FiTrash2 /></button>
              </li>
            ))}
            {!data.rows.length && <li className="py-2 text-slate-400">None yet.</li>}
          </ul>
          <form onSubmit={add} className="flex flex-wrap items-end gap-2">
            {c.fields.map((f) => <div key={f.k} className="min-w-40 flex-1"><Field f={f} value={values[f.k]} refs={data.refs} onChange={(v) => set((s) => ({ ...s, [f.k]: v }))} /></div>)}
            <button className="btn"><FiPlus />Add</button>
          </form>
        </>
      )}
      {confirm && <Confirm text="Remove this entry?" onClose={() => setConfirm(null)} onYes={async () => { try { await db.remove(c.table, confirm.id); reload(); } catch (e) { toast(e.message, 'error'); } }} />}
    </section>
  );
}

function History({ cfg, parent }) {
  const { data, loading, error } = useLoad(() => db.all(cfg.history.table, { [cfg.history.fk]: `eq.${parent.id}`, order: 'donation_date.desc' }), [parent.id]);
  return (
    <section className="mt-5 border-t border-slate-100 pt-4">
      <h3 className="mb-2 font-semibold">Donation history</h3>
      {error && <ErrorBox error={error} />}
      {loading ? <Spinner /> : data && (data.length ? (
        <ul className="divide-y divide-slate-100">
          {data.map((d) => <li key={d.id} className="flex justify-between py-2"><span>{day(d.donation_date)} · {d.category} · {label(d.payment_method)}</span><b>{money(d.amount)}</b></li>)}
          <li className="flex justify-between py-2 font-semibold"><span>Total</span><span>{money(data.reduce((s, d) => s + Number(d.amount), 0))}</span></li>
        </ul>
      ) : <p className="text-slate-400">No donations yet.</p>)}
    </section>
  );
}

function IdCard({ m, onClose }) {
  const { data: photo } = useLoad(async () => (m.photo_path ? storage.signedUrl(m.photo_path) : null), [m.id]);
  return (
    <Modal title="Member ID card" onClose={onClose}>
      <div className="id-card print-area mx-auto w-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-white text-center">
        <div className="bg-gradient-to-br from-emerald-600 to-blue-700 px-4 pb-12 pt-4"><div className="flex justify-center"><Logo light /></div><p className="text-xs uppercase tracking-widest text-emerald-50">Foundation member</p></div>
        {photo ? <img src={photo} alt="" className="mx-auto -mt-10 size-24 rounded-full border-4 border-white object-cover" />
          : <div className="mx-auto -mt-10 flex size-24 items-center justify-center rounded-full border-4 border-white bg-slate-100 text-3xl font-bold text-slate-400">{m.full_name[0]}</div>}
        <h3 className="mt-2 px-3 text-lg font-bold">{m.full_name}</h3>
        <p className="font-mono font-semibold text-emerald-700">{m.member_code}</p>
        <dl className="mx-auto my-3 grid w-fit grid-cols-[auto_auto] gap-x-3 text-left text-sm">
          <dt className="text-slate-400">Phone</dt><dd>{m.phone || '—'}</dd>
          <dt className="text-slate-400">Blood</dt><dd>{m.blood_group || '—'}</dd>
          <dt className="text-slate-400">Joined</dt><dd>{day(m.joining_date)}</dd>
        </dl>
        <p className="bg-slate-50 py-2 text-xs text-slate-400">Smart BeatTU Foundation</p>
      </div>
      <div className="no-print mt-4 flex justify-center"><button className="btn" onClick={() => print()}><FiPrinter />Print card</button></div>
    </Modal>
  );
}

export function CrudPage({ table, openNew }) {
  const cfg = entities[table];
  const toast = useToast();
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({});
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [form, setForm] = useState(openNew ? {} : null);
  const [view, setView] = useState(null);
  const [card, setCard] = useState(null);
  const [del, setDel] = useState(null);
  const { data, loading, error, reload } = useLoad(async () => ({
    rows: await db.all(table, { order: cfg.order + ',id.asc' }),
    refs: await loadRefs(cfg.fields),
  }), [table]);
  useEffect(() => setPage(0), [q, filters, from, to]);

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.rows.filter((r) =>
      (!needle || [r.member_code, ...cfg.fields.map((f) => display(cfg, r, f.k, data.refs)), ...cfg.fields.map((f) => r[f.k])].join(' ').toLowerCase().includes(needle)) &&
      Object.entries(filters).every(([k, v]) => !v || String(r[k]) === v) &&
      (!from || (r[cfg.dateField] || '') >= from) && (!to || (r[cfg.dateField] && r[cfg.dateField] <= to)));
  }, [data, q, filters, from, to]);

  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / SIZE) - 1));
  const shown = rows.slice(current * SIZE, current * SIZE + SIZE);

  async function remove(r) {
    try {
      await db.remove(table, r.id);
      cfg.fields.filter((f) => f.type === 'file' && r[f.k]).forEach((f) => storage.remove(f.bucket, r[f.k]).catch(() => {}));
      toast(`${cfg.one} deleted.`);
      reload();
    } catch (e) { toast(e.message, 'error'); }
  }
  const cell = (r, k) => (k === 'status' ? <Badge value={r.status} /> : display(cfg, r, k, data.refs));
  const actions = (r) => (
    <div className="flex justify-end gap-1">
      <button className="icon-btn" title="View" aria-label="View" onClick={() => setView(r)}><FiEye /></button>
      {cfg.idCard && <button className="icon-btn" title="ID card" aria-label="ID card" onClick={() => setCard(r)}><FiCreditCard /></button>}
      <button className="icon-btn text-blue-600" title="Edit" aria-label="Edit" onClick={() => setForm(r)}><FiEdit2 /></button>
      <button className="icon-btn text-red-600" title="Delete" aria-label="Delete" onClick={() => setDel(r)}><FiTrash2 /></button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="h1">{cfg.title}</h1>
          {cfg.total && data && <p className="text-sm text-slate-500">Total shown: <b className="text-slate-800">{money(rows.reduce((s, r) => s + Number(r[cfg.total]), 0))}</b></p>}
        </div>
        <button className="btn" disabled={!data} onClick={() => setForm({})}><FiPlus />Add {cfg.one.toLowerCase()}</button>
      </div>
      <div className="card">
        <div className="flex flex-wrap gap-2 border-b border-slate-100 p-3">
          <div className="relative min-w-52 flex-1"><FiSearch className="absolute left-3 top-3 text-slate-400" />
            <input className="input pl-9" placeholder={`Search ${cfg.title.toLowerCase()}…`} aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {(cfg.filters || []).map((k) => (
            <select key={k} className="input w-auto" aria-label={'Filter ' + columnLabel(cfg, k)} value={filters[k] || ''} onChange={(e) => setFilters((s) => ({ ...s, [k]: e.target.value }))}>
              <option value="">{k === 'is_archived' ? 'Current and archived' : 'All: ' + columnLabel(cfg, k)}</option>
              {[...new Set([...(cfg.fields.find((f) => f.k === k).options || []), ...(k === 'is_archived' ? ['false', 'true'] : (data?.rows || []).map((r) => String(r[k])))])].map((o) => (
                <option key={o} value={o}>{k === 'is_archived' ? (o === 'true' ? 'Archived' : 'Current') : label(o)}</option>
              ))}
            </select>
          ))}
          {cfg.dateField && <div className="flex items-center gap-1 text-sm text-slate-400">
            <input type="date" className="input w-auto" aria-label="From date" value={from} onChange={(e) => setFrom(e.target.value)} />–
            <input type="date" className="input w-auto" aria-label="To date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>}
        </div>
        {error ? <ErrorBox error={error} retry={reload} /> : loading && !data ? <Spinner /> : !rows.length ? (
          <Empty text={data.rows.length ? 'Nothing matches your search.' : `No ${cfg.title.toLowerCase()} yet.`}>
            {!data.rows.length && <button className="btn" onClick={() => setForm({})}><FiPlus />Add the first one</button>}
          </Empty>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr>{cfg.columns.map((k) => <th key={k} className="px-4 py-3 font-semibold">{columnLabel(cfg, k)}</th>)}<th className="px-4 py-3 text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-100">{shown.map((r) => <tr key={r.id} className="hover:bg-slate-50">{cfg.columns.map((k) => <td key={k} className="max-w-xs truncate px-4 py-3">{cell(r, k)}</td>)}<td className="px-4 py-2">{actions(r)}</td></tr>)}</tbody>
              </table>
            </div>
            <ul className="divide-y divide-slate-100 md:hidden">
              {shown.map((r) => (
                <li key={r.id} className="p-4">
                  <dl className="space-y-1 text-sm">{cfg.columns.map((k) => <div key={k} className="flex justify-between gap-3"><dt className="text-slate-400">{columnLabel(cfg, k)}</dt><dd className="min-w-0 truncate text-right">{cell(r, k)}</dd></div>)}</dl>
                  <div className="mt-2">{actions(r)}</div>
                </li>
              ))}
            </ul>
            <Pager page={current} total={rows.length} size={SIZE} onPage={setPage} />
          </>
        )}
      </div>
      {form && data && <Form cfg={cfg} table={table} row={form.id ? form : null} refs={data.refs} onClose={() => setForm(null)} onDone={() => { setForm(null); reload(); }} />}
      {view && (
        <Modal wide title={`${cfg.one} details`} onClose={() => setView(null)}>
          <dl className="grid gap-3 sm:grid-cols-2">
            {view.member_code && <div><dt className="label">Member ID</dt><dd className="font-mono font-semibold">{view.member_code}</dd></div>}
            {cfg.fields.map((f) => <div key={f.k} className={f.type === 'textarea' || f.type === 'file' ? 'sm:col-span-2' : ''}><dt className="label">{f.l}</dt>
              <dd className="whitespace-pre-wrap break-words">{f.type === 'file' ? (view[f.k] ? <FileView f={f} path={view[f.k]} /> : '—') : display(cfg, view, f.k, data.refs)}</dd></div>)}
          </dl>
          {cfg.children && <Children cfg={cfg} parent={view} />}
          {cfg.history && <History cfg={cfg} parent={view} />}
        </Modal>
      )}
      {card && <IdCard m={card} onClose={() => setCard(null)} />}
      {del && <Confirm text={`Delete this ${cfg.one.toLowerCase()} (${display(cfg, del, cfg.name, data.refs)})? This cannot be undone.`} onClose={() => setDel(null)} onYes={() => remove(del)} />}
    </div>
  );
}
