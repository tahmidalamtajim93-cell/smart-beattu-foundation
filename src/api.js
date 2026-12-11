// Small client for the Supabase REST, Auth and Storage APIs (no extra dependency).
const cfg = window.SBF_CONFIG || {};
const URL_ = (cfg.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = cfg.SUPABASE_ANON_KEY || '';
export const configured = Boolean(URL_ && KEY);
const STORE = 'sbf.session'; // only the login session lives in the browser; all records live in the database

let session = null;
try { session = JSON.parse(localStorage.getItem(STORE)); } catch {}
const listeners = new Set();
function setSession(s) {
  session = s && s.access_token
    ? { ...s, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + Number(s.expires_in || 3600) }
    : null;
  try { session ? localStorage.setItem(STORE, JSON.stringify(session)) : localStorage.removeItem(STORE); } catch {}
  listeners.forEach((f) => f(session));
}
export const onAuth = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const getSession = () => session;

async function parse(res) {
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!res.ok) {
    const e = new Error(body?.message || body?.msg || body?.error_description || body?.error || `Request failed (${res.status})`);
    e.status = res.status; e.code = body?.code;
    if (e.code === '23503') e.message = 'This record is used by other records, so it cannot be deleted.';
    if (e.code === '23505') e.message = 'This record already exists.';
    if (e.code === '42501') e.message = 'You do not have permission to do this.';
    throw e;
  }
  return body;
}

let refreshing = null;
async function token() {
  if (!session) return KEY;
  if (session.expires_at - 60 < Date.now() / 1000) {
    refreshing ||= fetch(`${URL_}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    }).then(parse).then(setSession)
      .catch((e) => { if (e.status >= 400 && e.status < 500) setSession(null); else throw e; })
      .finally(() => { refreshing = null; });
    await refreshing;
  }
  return session?.access_token || KEY;
}
async function call(path, { method = 'GET', body, headers = {}, raw } = {}) {
  const t = await token();
  const h = { apikey: KEY, ...(t !== KEY && { Authorization: `Bearer ${t}` }), ...headers };
  if (body && !raw) h['Content-Type'] = 'application/json';
  return parse(await fetch(URL_ + path, { method, headers: h, body: raw ? body : body && JSON.stringify(body) }));
}

export const auth = {
  async signIn(email, password) {
    setSession(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }));
  },
  async signOut() {
    try { await call('/auth/v1/logout', { method: 'POST' }); } catch {}
    setSession(null);
  },
  sendReset(email) {
    const to = encodeURIComponent(location.origin + location.pathname);
    return call(`/auth/v1/recover?redirect_to=${to}`, { method: 'POST', body: { email } });
  },
  updatePassword: (password) => call('/auth/v1/user', { method: 'PUT', body: { password } }),
  // Handles the link in the password-reset e-mail.
  consumeRecovery() {
    const p = new URLSearchParams(location.hash.slice(1));
    if (!p.get('access_token')) return false;
    setSession(Object.fromEntries(p));
    history.replaceState(null, '', location.pathname + '#/reset-password');
    return true;
  },
};

const qs = (q) => (q ? '?' + new URLSearchParams(q).toString() : '');
export const db = {
  // Reads every row, in pages of 1000, so totals and reports are never cut off.
  async all(table, query = {}) {
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const page = await call(`/rest/v1/${table}${qs({ select: '*', ...query, limit: 1000, offset })}`);
      rows.push(...page);
      if (page.length < 1000) return rows;
    }
  },
  list: (table, query) => call(`/rest/v1/${table}${qs({ select: '*', ...query })}`),
  insert: (table, row) => call(`/rest/v1/${table}`, { method: 'POST', body: row, headers: { Prefer: 'return=representation' } }),
  async update(table, id, row) {
    const out = await call(`/rest/v1/${table}?id=eq.${id}`, { method: 'PATCH', body: row, headers: { Prefer: 'return=representation' } });
    if (!out.length) throw new Error('Nothing was changed. You may not have permission.');
    return out;
  },
  async remove(table, id) {
    const out = await call(`/rest/v1/${table}?id=eq.${id}`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    if (!out.length) throw new Error('Nothing was deleted. You may not have permission.');
    return out;
  },
  rpc: (fn, args = {}) => call(`/rest/v1/rpc/${fn}`, { method: 'POST', body: args }),
};

export const storage = {
  async upload(bucket, folder, file) {
    if (file.size > 5 * 1024 * 1024) throw new Error('File must be 5 MB or smaller.');
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${folder}/${crypto.randomUUID()}.${ext}`;
    await call(`/storage/v1/object/${bucket}/${path}`, { method: 'POST', body: file, raw: true, headers: { 'Content-Type': file.type } });
    return path;
  },
  remove: (bucket, path) => call(`/storage/v1/object/${bucket}/${path}`, { method: 'DELETE' }),
  publicUrl: (path) => `${URL_}/storage/v1/object/public/media/${path}`,
  async signedUrl(path) {
    const out = await call(`/storage/v1/object/sign/private/${path}`, { method: 'POST', body: { expiresIn: 600 } });
    return `${URL_}/storage/v1${out.signedURL}`;
  },
};
