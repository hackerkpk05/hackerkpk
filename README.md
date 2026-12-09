# HACKER KPK LMS

Vite + React SPA on Vercel, backed only by Supabase (Auth, Postgres, Storage, RLS, Edge Functions). PayPal Orders API with server-side capture.

## Trainings (fixed)
| Level | Training | Rank | Price |
|---|---|---|---|
| 01 | Hacker Essentials | Associate Hacker | PKR 9,300 |
| 02 | Offensive Hacker | Specialist Hacker | PKR 11,300 |
| 03 | Red Team Hacker | Master Hacker | PKR 14,300 |

## Run locally
```
npm install
cp .env.example .env   # VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY (public values)
npm run dev
```

## Security model
- No service-role key or PayPal secret in the browser or the repo. PayPal secrets live in Supabase Edge Function secrets.
- Admin = a row in `user_roles`, checked by `is_admin()` in RLS and every admin RPC. Never decided by email on the frontend.
- Quiz answers are in an admin-only table; grading happens in `submit_quiz`.
- Enrollment happens only via `finalize_payment` (service role, after verified PayPal capture) or `admin_enroll`.
- Audit log on sensitive tables; rate limits on contact form and order creation.

## Setup still needed (cannot be done from code)
1. Supabase Edge Function secrets: `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_ENV` (`sandbox`/`live`), `PAYPAL_WEBHOOK_ID`.
   Webhook URL: `https://iikonyvojyoqkefibqlk.supabase.co/functions/v1/paypal-webhook`
2. Supabase Auth: Site URL `https://hackerkpk.com`; redirect URLs `/auth/callback`, `/reset-password`; enable Google provider if wanted; SMS provider for phone OTP; custom SMTP recommended.
3. First admin: insert your user id into `public.user_roles` (role `admin`) via the SQL editor.
4. Domain: add hackerkpk.com to the Vercel project and set DNS at your registrar.
5. Rotate the MongoDB credentials that were shared earlier (MongoDB is no longer used).

## Honest notes
- PayPal generally cannot receive payments for Pakistan-registered business accounts. Verify merchant eligibility before promising real payments. JazzCash/Easypaisa are shown as "Coming soon".
- Vercel Hobby is for non-commercial use; Supabase free tier is 500 MB DB / 1 GB storage and pauses on inactivity.

## Content
Admins manage trainings, modules, lessons, videos (YouTube/Vimeo/Drive links), files, quizzes, projects, certificates and hacker profiles from `/admin`. No redeploy is needed.
