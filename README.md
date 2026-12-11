# Smart BeatTU Foundation Management Website

React 19 + Tailwind CSS 4 front end (built with esbuild) and Supabase (PostgreSQL, Auth, Storage).

## Current state
- Database: Supabase project `hdabbfkbjztfhnzdjrpw` (dashboard name "Britti"), migrations applied.
- `public/config.js` holds its URL and publishable key (safe to publish; row level security protects data).
- Live: https://smart-beattu.onrender.com (Render static site; after a push, use Manual Deploy in Render if it does not rebuild by itself).
- Code: https://github.com/tahmidalamtajim93-cell/smart-beattu-foundation

## 1. Optional: also publish on Cloudflare Pages
1. Cloudflare dashboard > Workers & Pages > Create > Pages > **Upload assets**.
2. Project name `smart-beattu`, upload `smart-beattu-upload.zip`, then Deploy.
3. Your address is shown after deploying (`https://smart-beattu.pages.dev` if the name is free).

## 2. Create the first Super Admin
1. Supabase > Authentication > Users > **Add user** (email + password, tick Auto Confirm).
2. Supabase > SQL Editor, run `supabase/make_super_admin.sql` with your email.

## 3. Auth settings (Supabase > Authentication)
- URL Configuration: set **Site URL** and add a **Redirect URL** with `https://smart-beattu.onrender.com` (needed for password reset).
- Sign In / Providers: turn **Allow new users to sign up** OFF. Add accounts from the Users page.
- The built-in e-mail sender is heavily rate limited; set up custom SMTP for regular use.

## Roles
| Role | Access |
|---|---|
| Super Admin | Everything, including assigning roles |
| Admin | All records and website information |
| Accountant | Donors, donations, expenses, financial reports |
| Member | Own membership record (matched by e-mail) |

## Develop
    npm install
    npm run build        # output in dist/
`tests/run.sh` runs browser tests against a local PostgreSQL with a stand-in for Supabase's API.

For another Supabase project: run the files in `supabase/migrations/` in order, then edit `public/config.js`.

## Limitations
- Donations are recorded by hand; there is no online payment gateway.
- PDF pages are images (so Bangla renders correctly); the text in them cannot be selected.
- Tables load all rows and filter in the browser; fine for thousands of records, not millions.
