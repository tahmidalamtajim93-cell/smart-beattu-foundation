import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { FiX, FiLoader, FiInbox, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';

export const money = (n) => '৳' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const day = (d) => (d ? new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const label = (s) => ({ bkash: 'bKash', nagad: 'Nagad', cash: 'Cash', bank_transfer: 'Bank Transfer', super_admin: 'Super Admin' }[s] || String(s ?? '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()));

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function Toasts({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, type = 'ok') => {
    const id = Math.random();
    setItems((x) => [...x, { id, message, type }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print fixed bottom-4 right-4 left-4 sm:left-auto z-[60] flex flex-col gap-2" role="status">
        {items.map((t) => (
          <div key={t.id} className={`toast flex items-center gap-2 rounded-xl px-4 py-3 text-sm text-white shadow-lg ${t.type === 'error' ? 'bg-red-600' : 'bg-emerald-600'}`}>
            {t.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}{t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const Spinner = () => (<div className="flex justify-center p-12 text-emerald-600" aria-label="Loading"><FiLoader className="animate-spin text-2xl" /></div>);
export const Empty = ({ text = 'No records yet.', children }) => (
  <div className="flex flex-col items-center gap-3 p-10 text-center text-slate-500"><FiInbox className="text-3xl text-slate-300" /><p>{text}</p>{children}</div>
);
export const ErrorBox = ({ error, retry }) => (
  <div className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">{error}{retry && <button className="btn-ghost ml-3" onClick={retry}>Try again</button>}</div>
);
export const Badge = ({ value }) => {
  const tone = /^(active|completed|published|yes)$/.test(value) ? 'bg-emerald-100 text-emerald-800'
    : /^(ongoing|upcoming|planned)$/.test(value) ? 'bg-blue-100 text-blue-800'
    : /^(cancelled|suspended)$/.test(value) ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-600';
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>{label(value)}</span>;
};

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}>
        <div className="no-print sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-3">
          <h2 className="font-semibold">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><FiX /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ text, onYes, onClose }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Please confirm" onClose={onClose}>
      <p className="mb-5 text-slate-600">{text}</p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn-danger" disabled={busy} onClick={async () => { setBusy(true); await onYes(); onClose(); }}>Delete</button>
      </div>
    </Modal>
  );
}

export function Pager({ page, total, size, onPage }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="no-print flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
      <span>{total} record{total === 1 ? '' : 's'} · page {page + 1} of {pages}</span>
      <div className="flex gap-2">
        <button className="btn-ghost" disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</button>
        <button className="btn-ghost" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

export function useLoad(fn, deps) {
  const [state, set] = useState({ loading: true, data: null, error: '' });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    set((s) => ({ ...s, loading: true, error: '' }));
    fn().then((data) => live && set({ loading: false, data, error: '' }))
      .catch((e) => live && set({ loading: false, data: null, error: e.message }));
    return () => { live = false; };
  }, [...deps, n]);
  return { ...state, reload: () => setN((x) => x + 1) };
}

export const Logo = ({ light }) => (
  <span className="flex items-center gap-2.5">
    <svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true">
      <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#10b981" /><stop offset="1" stopColor="#2563eb" /></linearGradient></defs>
      <rect width="40" height="40" rx="11" fill="url(#lg)" />
      <path d="M7 22h6l3-9 6 16 4-11 2 4h5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <span className={`text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>Smart BeatTU</span>
  </span>
);
