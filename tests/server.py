"""Local test double for Supabase: serves dist/ and translates the REST calls the app
makes into SQL run under the matching database role, so real RLS policies apply.
It is NOT Supabase; auth tokens and file storage are simulated."""
import base64, json, os, re, subprocess, sys, uuid
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlsplit, parse_qsl

DIST = os.path.join(os.path.dirname(__file__), '..', 'dist')
PSQL = ['psql', '-h', '/tmp/sbf-pg', '-p', '55432', '-U', 'postgres', '-d', 'postgres', '-X', '-q', '-t', '-A', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose']
FILES = {}
USERS = {}  # email -> (password, id)

def lit(v):
    tag = 'q' + uuid.uuid4().hex[:8]
    return f'${tag}${v}${tag}$'
def ident(v):
    assert re.fullmatch(r'[a-z_0-9]+', v), v
    return v

class DbError(Exception):
    pass

def sql(query, claims=None):
    pre = 'begin;\n'
    if claims is not None:
        role = 'authenticated' if claims else 'anon'
        pre += f"set local role {role};\nselect set_config('request.jwt.claims', {lit(json.dumps(claims))}, true) \\g /dev/null\n"
    p = subprocess.run(PSQL, input=pre + query + ';\ncommit;\n', capture_output=True, text=True)
    if p.returncode:
        m = re.search(r'ERROR:\s+(\w{5}):\s+(.*)', p.stderr)
        raise DbError(m.group(1) if m else 'XX000', m.group(2) if m else p.stderr)
    return p.stdout.strip()

def token(uid, email):
    enc = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
    return f"{enc({'alg':'none'})}.{enc({'sub':uid,'email':email,'role':'authenticated'})}.test"

class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=DIST, **k)
    def log_message(self, *a): pass
    def send(self, code, body, ctype='application/json'):
        data = body if isinstance(body, bytes) else (body if isinstance(body, str) else json.dumps(body)).encode()
        self.send_response(code); self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(data))); self.end_headers(); self.wfile.write(data)
    def claims(self):
        t = self.headers.get('Authorization', '').removeprefix('Bearer ')
        if t.count('.') != 2: return {}
        p = t.split('.')[1]
        return json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4)))
    def body(self):
        return self.rfile.read(int(self.headers.get('Content-Length') or 0))
    def handle_api(self):
        u = urlsplit(self.path); path = u.path; q = parse_qsl(u.query); raw = self.body()
        if path == '/config.js':
            return self.send(200, f"window.SBF_CONFIG={{SUPABASE_URL:location.origin,SUPABASE_ANON_KEY:'test-anon'}};", 'text/javascript')
        if path.startswith('/auth/v1/'):
            if path.endswith('/token'):
                b = json.loads(raw); user = USERS.get(b.get('email'))
                if not user or user[0] != b.get('password'): return self.send(400, {'error_description': 'Invalid login credentials'})
                return self.send(200, {'access_token': token(user[1], b['email']), 'refresh_token': 'r', 'expires_in': 3600})
            if path.endswith('/user') and self.command == 'PUT':
                email = self.claims()['email']; USERS[email] = (json.loads(raw)['password'], USERS[email][1])
            return self.send(200, {})
        claims = self.claims()
        if path.startswith('/storage/v1/'):
            m = re.match(r'/storage/v1/object/(sign/|public/)?([a-z]+)/(.+)', path)
            kind, bucket, name = m.groups()
            if self.command == 'GET':
                return self.send(200, FILES[(bucket, name)], 'image/png') if (bucket, name) in FILES else self.send(404, {})
            if kind == 'sign/':
                found = sql(f"select count(*) from storage.objects where bucket_id={lit(bucket)} and name={lit(name)}", claims)
                return self.send(200, {'signedURL': f'/object/public/{bucket}/{name}'}) if found == '1' else self.send(400, {'message': 'Object not found'})
            if self.command == 'POST':
                sql(f"insert into storage.objects values ({lit(bucket)},{lit(name)})", claims); FILES[(bucket, name)] = raw
            else:
                sql(f"delete from storage.objects where bucket_id={lit(bucket)} and name={lit(name)}", claims); FILES.pop((bucket, name), None)
            return self.send(200, {})
        if path.startswith('/rest/v1/rpc/'):
            return self.send(200, sql(f"select to_json(public.{ident(path.rsplit('/', 1)[1])}())", claims) or 'null')
        table = ident(path.removeprefix('/rest/v1/'))
        where, order, limit, offset, cols = [], '', '', '', '*'
        for k, v in q:
            if k == 'select': cols = ','.join(ident(c) for c in v.split(',')) if v != '*' else '*'
            elif k == 'limit': limit = f' limit {int(v)}'
            elif k == 'offset': offset = f' offset {int(v)}'
            elif k == 'order':
                parts = [s.split('.') for s in v.split(',')]
                order = ' order by ' + ','.join(ident(p[0]) + (' desc' if 'desc' in p else '') + (' nulls last' if 'nullslast' in p else '') for p in parts)
            else:
                op, val = v.split('.', 1)
                where.append(f"{ident(k)} {dict(eq='=', gte='>=', ilike='ilike')[op]} {lit(val)}")
        w = (' where ' + ' and '.join(where)) if where else ''
        agg = lambda inner: sql(f"with r as ({inner}) select coalesce(json_agg(r), '[]') from r", claims)
        if self.command == 'GET': return self.send(200, agg(f'select {cols} from public.{table}{w}{order}{limit}{offset}'))
        if self.command == 'DELETE': return self.send(200, agg(f'delete from public.{table}{w} returning *'))
        row = json.loads(raw); names = ','.join(ident(c) for c in row)
        src = f'select {names} from json_populate_record(null::public.{table}, {lit(json.dumps(row))})'
        if self.command == 'POST': return self.send(201, agg(f'insert into public.{table} ({names}) {src} returning *'))
        return self.send(200, agg(f'update public.{table} set ({names}) = row({names}) from ({src}) s{w} returning {table}.*') if False else agg(f'update public.{table} set ({names}) = ({src}){w} returning *') if len(row) > 1 else agg(f'update public.{table} set {names} = ({src}){w} returning *'))
    def route(self):
        if self.path.startswith(('/auth/', '/rest/', '/storage/', '/config.js')):
            try: return self.handle_api()
            except DbError as e:
                code, msg = e.args
                return self.send(403 if code == '42501' else 400, {'code': code, 'message': msg})
        return super().do_GET()
    do_GET = do_POST = do_PATCH = do_DELETE = do_PUT = route

def seed_users():
    for role in ['super_admin', 'admin', 'accountant', 'member']:
        email = f'{role}@test.local'
        uid = sql(f"insert into auth.users(email) values ('{email}') returning id")
        sql(f"update public.profiles set role='{role}' where id='{uid}'")
        USERS[email] = ('password123', uid)

if __name__ == '__main__':
    seed_users()
    ThreadingHTTPServer(('127.0.0.1', 8765), H).serve_forever()
