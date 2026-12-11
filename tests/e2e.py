import base64, json, os, sys, urllib.request
from playwright.sync_api import sync_playwright, expect

B = 'http://127.0.0.1:8765'
SHOTS = os.environ.get('SHOTS', '/tmp/sbf-shots'); os.makedirs(SHOTS, exist_ok=True)
expect.set_options(timeout=15000)
results = []
def check(name, fn):
    try: fn(); results.append((True, name)); print('PASS', name, flush=True)
    except Exception as e: results.append((False, name)); print('FAIL', name, str(e).split('\n')[0:6], flush=True)

def api(method, path, body=None, tok=None):
    r = urllib.request.Request(B + path, method=method, data=json.dumps(body).encode() if body is not None else None, headers={'Authorization': 'Bearer ' + (tok or 'test-anon'), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(r) as x: return x.status, json.loads(x.read() or b'null')
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'null')
def login_api(role):
    return api('POST', '/auth/v1/token?grant_type=password', {'email': f'{role}@test.local', 'password': 'password123'})[1]['access_token']

PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpEJQAAAABJRU5ErkJggg==')

with sync_playwright() as p:
    br = p.chromium.launch(); ctx = br.new_context(viewport={'width': 1366, 'height': 850}, accept_downloads=True); pg = ctx.new_page()
    errors = []; pg.on('pageerror', lambda e: errors.append(str(e)))
    dlg = pg.get_by_role('dialog')
    def nav(name): pg.locator('aside').get_by_role('button', name=name, exact=True).click(); expect(pg.locator('main h1')).to_have_text(name)
    def login(role, pw='password123'):
        pg.goto(B + '/#/login'); pg.fill('#email', f'{role}@test.local'); pg.fill('#password', pw); pg.get_by_role('button', name='Login', exact=True).click()
    def logout(): pg.get_by_role('button', name='Logout').click(); expect(pg.locator('#email')).to_be_visible()
    def save(): dlg.get_by_role('button', name='Save', exact=True).click(); expect(pg.get_by_role('dialog')).to_have_count(0)
    def add(one): pg.get_by_role('button', name=f'Add {one}', exact=True).click()
    def table(): return pg.locator('table')

    def inaugurate():
        pg.goto(B + '/'); pg.get_by_role('button', name='উদ্বোধন করুন').wait_for(); pg.screenshot(path=f'{SHOTS}/ceremony.png')
        pg.get_by_role('button', name='উদ্বোধন করুন').click(); expect(pg.get_by_role('heading', name='শুভ উদ্বোধন!')).to_be_visible(); pg.wait_for_timeout(2000); pg.screenshot(path=f'{SHOTS}/celebrate.png')
        first = api('GET', '/rest/v1/settings?id=eq.1')[1][0]['launched_at']
        assert api('POST', '/rest/v1/rpc/inaugurate', {})[1] == first, 'date must not change'
        pg.get_by_role('button', name='ওয়েবসাইটে প্রবেশ করুন').click(); expect(pg.locator('header')).to_be_visible()
        other = br.new_context().new_page(); other.goto(B + '/'); expect(other.locator('header')).to_be_visible(); assert other.get_by_role('button', name='উদ্বোধন করুন').count() == 0; other.close()
    check('inauguration happens only once', inaugurate)
    def public_pages():
        for h in ['', 'committee', 'gallery', 'about', 'projects', 'activities', 'events', 'notices', 'contact']:
            pg.goto(B + '/#/' + h); pg.wait_for_load_state('networkidle'); expect(pg.locator('main')).to_be_visible()
            assert pg.get_by_text('Try again').count() == 0, h
    check('public pages load', public_pages)
    def bad_login():
        login('admin', 'wrong'); expect(pg.get_by_text('Invalid login credentials')).to_be_visible()
        pg.goto(B + '/#/admin/members'); expect(pg.locator('#password')).to_be_visible()
    check('wrong password rejected, admin route protected', bad_login)
    check('login', lambda: (login('super_admin'), expect(pg.locator('main h1')).to_have_text('Dashboard')))

    def member_add():
        nav('Members'); expect(pg.get_by_text('No members yet.')).to_be_visible()
        add('member'); pg.fill('#full_name', 'রহিম উদ্দিন'); pg.fill('#phone', '01700000001'); pg.fill('#email', 'member@test.local')
        pg.set_input_files('#photo_path', files=[{'name': 'a.png', 'mimeType': 'image/png', 'buffer': PNG}]); save()
        expect(table()).to_contain_text('SBF-0001')
        add('member'); pg.fill('#full_name', 'Karim Mia'); pg.select_option('#status', 'inactive'); save()
        expect(table()).to_contain_text('Karim Mia')
    check('add member with photo and unique ID', member_add)
    def member_search():
        pg.get_by_label('Search').fill('karim'); expect(table().locator('tbody tr')).to_have_count(1); pg.get_by_label('Search').fill('')
        pg.get_by_label('Filter Membership status').select_option('active'); expect(table().locator('tbody tr')).to_have_count(1); expect(table()).to_contain_text('রহিম'); pg.get_by_label('Filter Membership status').select_option('')
    check('member search and filter', member_search)
    def member_edit():
        pg.locator('tr', has_text='Karim Mia').get_by_label('Edit').click(); pg.fill('#full_name', 'Karim Ahmed'); save(); expect(table()).to_contain_text('Karim Ahmed')
    check('edit member', member_edit)
    def id_card():
        pg.locator('tr', has_text='রহিম').get_by_label('ID card').click(); expect(dlg).to_contain_text('SBF-0001'); expect(dlg.locator('img.rounded-full')).to_be_visible()
        pg.screenshot(path=f'{SHOTS}/idcard.png'); pg.emulate_media(media='print'); pg.pdf(path=f'{SHOTS}/idcard-print.pdf'); pg.emulate_media(media='screen'); pg.keyboard.press('Escape')
    check('printable ID card', id_card)
    def member_delete():
        pg.locator('tr', has_text='Karim Ahmed').get_by_label('Delete').click(); dlg.get_by_role('button', name='Cancel').click(); expect(table()).to_contain_text('Karim Ahmed')
        pg.locator('tr', has_text='Karim Ahmed').get_by_label('Delete').click(); dlg.get_by_role('button', name='Delete').click(); expect(table()).not_to_contain_text('Karim Ahmed')
    check('delete member asks for confirmation', member_delete)

    def money_flow():
        nav('Donors'); add('donor'); pg.fill('#name', 'Salma Begum'); save()
        nav('Donations'); add('donation'); pg.select_option('#donor_id', label='Salma Begum'); pg.fill('#amount', '5000'); pg.select_option('#payment_method', 'bkash'); pg.fill('#reference', 'TX123'); save()
        expect(table()).to_contain_text('৳5,000')
        nav('Expenses'); add('expense'); pg.fill('#category', 'Relief'); pg.fill('#amount', '1250.50'); pg.fill('#description', 'Blankets')
        pg.set_input_files('#receipt_path', files=[{'name': 'r.png', 'mimeType': 'image/png', 'buffer': PNG}]); save(); expect(table()).to_contain_text('Blankets')
        nav('Dashboard'); expect(pg.locator('main')).to_contain_text('৳3,749.5'); pg.screenshot(path=f'{SHOTS}/dashboard.png', full_page=True)
    check('donation - expense = balance on dashboard', money_flow)
    def donor_guard():
        nav('Donors'); table().get_by_label('View').click(); expect(dlg).to_contain_text('Donation history'); expect(dlg).to_contain_text('৳5,000'); pg.keyboard.press('Escape')
        table().get_by_label('Delete').click(); dlg.get_by_role('button', name='Delete').click(); expect(pg.get_by_text('cannot be deleted')).to_be_visible()
    check('donor history; donor with donations is protected', donor_guard)
    def money_edit_delete():
        nav('Expenses'); table().get_by_label('Edit').click(); pg.fill('#amount', '1000'); save(); expect(table()).to_contain_text('৳1,000')
        add('expense'); pg.fill('#category', 'Office'); pg.fill('#amount', '10'); pg.fill('#description', 'Temp'); save()
        pg.locator('tr', has_text='Temp').get_by_label('Delete').click(); dlg.get_by_role('button', name='Delete').click(); expect(table()).not_to_contain_text('Temp')
    check('edit and delete expense', money_edit_delete)

    def content():
        nav('Projects'); add('project'); pg.fill('#name', 'Winter Relief'); pg.fill('#budget', '20000'); pg.select_option('#status', 'ongoing'); pg.fill('#progress', '40')
        pg.set_input_files('#image_path', files=[{'name': 'p.png', 'mimeType': 'image/png', 'buffer': PNG}]); save()
        nav('Events'); add('event'); pg.fill('#title', 'Annual Meeting'); pg.fill('#event_date', '2030-01-15'); pg.fill('#location', 'Dhaka'); save()
        table().get_by_label('View').click(); dlg.locator('#name').fill('Nadia'); dlg.get_by_role('button', name='Add').click(); expect(dlg).to_contain_text('Participants (1)'); pg.keyboard.press('Escape')
        nav('Volunteers'); add('volunteer'); pg.fill('#name', 'Tanvir'); save()
        table().get_by_label('View').click(); dlg.locator('#project_id').select_option(label='Winter Relief'); dlg.get_by_role('button', name='Add').click(); expect(dlg).to_contain_text('Assigned projects (1)'); pg.keyboard.press('Escape')
        nav('Notices'); add('notice'); pg.fill('#title', 'Public notice'); pg.fill('#body', 'Hello everyone'); pg.check('#is_important'); save()
        add('notice'); pg.fill('#title', 'Draft secret'); pg.fill('#body', 'x'); pg.uncheck('#is_published'); save()
    check('projects, events, participants, volunteers, notices', content)
    def shown_publicly():
        pg.goto(B + '/#/notices'); expect(pg.locator('main').get_by_text('Public notice')).to_be_visible(); assert pg.get_by_text('Draft secret').count() == 0
        pg.goto(B + '/#/projects'); expect(pg.get_by_text('Winter Relief')).to_be_visible()
        pg.goto(B + '/#/events'); expect(pg.get_by_text('Annual Meeting')).to_be_visible()
        pg.goto(B + '/#/')
    check('published content on public site, drafts hidden', shown_publicly)
    def homepage_content():
        pg.goto(B + '/#/admin/gallery'); expect(pg.locator('main h1')).to_have_text('Gallery'); add('photo'); pg.fill('#title', 'Prize day'); pg.check('#in_slider')
        pg.set_input_files('#image_path', files=[{'name': 'g.png', 'mimeType': 'image/png', 'buffer': PNG}]); save(); expect(table()).to_contain_text('Prize day')
        nav('Committee'); add('person'); pg.fill('#name', 'Test Chair'); pg.fill('#designation', 'Chairman'); pg.fill('#message', 'Welcome all'); save()
        nav('Links'); add('link'); pg.fill('#title', 'Test link'); pg.fill('#url', 'https://example.com'); save()
        pg.goto(B + '/#/'); expect(pg.locator('main').get_by_text('Prize day').first).to_be_visible(); expect(pg.get_by_text('Welcome all')).to_be_visible(); expect(pg.get_by_text('Test link')).to_be_visible(); expect(pg.get_by_text('সক্রিয় সদস্য')).to_be_visible()
        pg.wait_for_load_state('networkidle'); pg.screenshot(path=f'{SHOTS}/home.png', full_page=True)
        assert api('POST', '/rest/v1/links', {'title': 'x', 'url': 'https://x.com'})[0] == 403
        assert api('POST', '/rest/v1/links', {'title': 'x', 'url': 'javascript:alert(1)'}, tok=login_api('admin'))[0] == 400
    check('slider, gallery, committee, links appear on home page', homepage_content)
    def reports():
        pg.goto(B + '/#/admin/reports')
        for t in ['members', 'donations', 'expenses', 'projects', 'statement', 'monthly', 'annual']:
            pg.select_option('#rt', t); expect(pg.locator('.print-area h2')).to_contain_text('report' if t != 'statement' else 'statement', ignore_case=True); expect(table().locator('tbody tr').first).to_be_visible()
        pg.select_option('#rt', 'statement'); expect(pg.locator('.print-area')).to_contain_text('Closing balance: 4000.00')
        with pg.expect_download() as d: pg.get_by_role('button', name='CSV').click()
        assert 'Salma Begum' in open(d.value.path(), encoding='utf-8-sig').read()
        pg.select_option('#rt', 'members'); expect(pg.locator('.print-area')).to_contain_text('রহিম')
        with pg.expect_download() as d: pg.get_by_role('button', name='PDF').click()
        d.value.save_as(f'{SHOTS}/members.pdf'); assert open(f'{SHOTS}/members.pdf', 'rb').read(5) == b'%PDF-'
        pg.fill('#rf', '2031-01-01'); expect(pg.get_by_text('No records for this selection.')).to_be_visible(); pg.fill('#rf', '')
    check('all reports, date filter, CSV and PDF', reports)
    def settings():
        nav('Settings'); pg.fill('#phone', '01999999999'); pg.get_by_role('button', name='Save information').click(); expect(pg.get_by_text('Website information saved.')).to_be_visible()
        pg.goto(B + '/#/contact'); expect(pg.get_by_text('01999999999')).to_be_visible(); pg.goto(B + '/#/admin/settings')
        expect(pg.get_by_label('Role of super_admin@test.local')).to_be_disabled()
    check('settings update public contact page', settings)
    def persist():
        pg.reload(); expect(pg.locator('main h1')).to_have_text('Settings'); logout()
        other = br.new_context().new_page(); other.goto(B + '/#/login'); other.fill('#email', 'admin@test.local'); other.fill('#password', 'password123'); other.get_by_role('button', name='Login', exact=True).click(); expect(other.locator('main h1')).to_have_text('Dashboard')
        other.goto(B + '/#/admin/members'); expect(other.locator('table')).to_contain_text('SBF-0001'); other.close()
    check('data persists after reload, logout and in another browser', persist)

    def security():
        for path in ['members', 'donors', 'donations', 'expenses', 'profiles', 'activity_logs', 'volunteers', 'event_participants']:
            assert api('GET', f'/rest/v1/{path}')[0] == 403, path
        assert api('POST', '/rest/v1/notices', {'title': 'x', 'body': 'y'})[0] == 403
        assert api('POST', '/rest/v1/rpc/dashboard_stats', {})[0] == 403
        m, a, ad = login_api('member'), login_api('accountant'), login_api('admin')
        assert [r['full_name'] for r in api('GET', '/rest/v1/members', tok=m)[1]] == ['রহিম উদ্দিন']
        assert api('GET', '/rest/v1/donations', tok=m)[1] == []
        assert api('POST', '/rest/v1/members', {'full_name': 'hack'}, tok=m)[0] == 403
        assert api('POST', '/rest/v1/members', {'full_name': 'hack'}, tok=a)[0] == 403
        assert api('GET', '/rest/v1/volunteers', tok=a)[1] == []
        for t in (m, a, ad):
            me = json.loads(base64.urlsafe_b64decode(t.split('.')[1] + '=='))['sub']
            assert api('PATCH', f'/rest/v1/profiles?id=eq.{me}', {'role': 'super_admin'}, tok=t)[1] == [], 'self-promotion'
        assert api('POST', '/rest/v1/activity_logs', {'action': 'x', 'entity': 'y'}, tok=ad)[0] == 403
        s = login_api('super_admin'); me = json.loads(base64.urlsafe_b64decode(s.split('.')[1] + '=='))['sub']
        assert api('PATCH', f'/rest/v1/profiles?id=eq.{me}', {'role': 'member'}, tok=s)[0] == 400
        assert api('POST', '/rest/v1/donations', {'donor_id': None, 'amount': -5, 'payment_method': 'cash'}, tok=a)[0] == 400
    check('row level security by role (anon, member, accountant, admin)', security)
    def role_ui():
        login('accountant'); expect(pg.locator('main h1')).to_have_text('Dashboard'); expect(pg.locator('aside button', has_text='Members')).to_have_count(0); logout()
        login('member'); expect(pg.locator('main h1')).to_have_text('My membership'); expect(pg.locator('main')).to_contain_text('SBF-0001'); logout()
    check('menus follow the role', role_ui)
    def reset():
        t = login_api('member'); pg.goto('about:blank'); pg.goto(f'{B}/#access_token={t}&refresh_token=r&expires_in=3600&type=recovery')
        pg.get_by_label('New password').fill('newpassword9'); pg.get_by_role('button', name='Save password').click(); expect(pg.get_by_text('Password updated.')).to_be_visible(); logout()
        login('member', 'newpassword9'); expect(pg.locator('main h1')).to_have_text('My membership'); logout()
    check('password reset link flow', reset)
    def mobile():
        pg.set_viewport_size({'width': 390, 'height': 800}); login('admin')
        for r in ['dashboard', 'members', 'donations', 'expenses', 'projects', 'events', 'volunteers', 'notices', 'reports', 'settings']:
            pg.goto(f'{B}/#/admin/{r}'); expect(pg.locator('main h1')).to_be_visible(); pg.wait_for_load_state('networkidle')
            w = pg.evaluate('document.documentElement.scrollWidth'); assert w <= 390, (r, w)
        pg.get_by_label('Open menu').click(); nav('Members'); pg.screenshot(path=f'{SHOTS}/mobile.png')
        for r in ['', 'projects', 'contact']:
            pg.goto(f'{B}/#/{r}'); pg.wait_for_load_state('networkidle'); assert pg.evaluate('document.documentElement.scrollWidth') <= 390, r
    check('mobile 390px: no sideways scroll, menu works', mobile)
    check('no JavaScript errors', lambda: errors == [] or (_ for _ in ()).throw(Exception(errors)))
    br.close()
print(f'\n{sum(r[0] for r in results)}/{len(results)} passed')
sys.exit(0 if all(r[0] for r in results) else 1)
