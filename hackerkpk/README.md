# HACKER KPK - Code

Become Hacker KPK. A learning platform (LMS): React + Express + MongoDB for course, student, enrollment, payment, project, internship and certificate records; Supabase Auth for email/Google login and password reset, with Supabase profiles/avatar storage. 3 training tracks, projects, internship, verified certificates, PayPal + Stripe integration code reserved for later activation, local gateways marked Coming Soon, and an admin portal.

**Architecture clarification:** this repository uses MongoDB/Mongoose as the LMS application database. Supabase is currently used for authentication and profile/avatar storage, not as the primary LMS database. Do not remove MongoDB or migrate to Supabase PostgreSQL without a deliberate data migration.

## Trainings (final): 3 names per level, used in 3 places
| Level | Main name (cards, ads) | Rank title (certificate, LinkedIn) | Track badge | Price |
|---|---|---|---|---|
| 1 | Hacker Essentials | Associate Hacker | Core Hacker Track | 9,300 PKR |
| 2 | Offensive Hacker | Specialist Hacker | Advanced Hacker Track | 11,300 PKR |
| 3 | Red Team Hacker | Master Hacker | Principal Hacker Track | 14,300 PKR |

Only 9,300 / 11,300 / 14,300 are accepted (database schema and admin both reject other prices). The full syllabus (12 / 12 / 9 modules, each with Lesson, Lab and Quiz) is created automatically on the first request. Every training has a detailed syllabus, outcomes, tools, requirements and schedule. Add videos or Drive links per lesson in **Admin > Trainings**. Level 2 and 3 include projects, level 3 includes the internship.

## Project structure
```
api/index.js      Vercel serverless entry (runs the Express app)
server/           Express + MongoDB (models, routes, seed)
supabase/         SQL for profiles + avatar storage (run once)
client/           React (Vite) website
vercel.json       Vercel settings
.env.example      List of settings (copy to .env locally, never commit .env)
```

## Run locally
1. `cp .env.example .env` and fill it in (MongoDB URI, Supabase URL + key, ADMIN_EMAIL).
2. Run `supabase/migrations/20261205000000_hackerkpk_profiles_and_avatars.sql` once in Supabase > SQL Editor.
3. `npm install`. The 3 trainings are created automatically on first run (or run `npm run seed`).
4. `npm run dev` (API on :5000). In another terminal: `cd client && npm install && npm run dev` (site on :5173).

## Deploy: GitHub -> Vercel -> hackerkpk.com
1. Upload this folder to GitHub. `.env` is in `.gitignore`, so your passwords stay private. Double-check no `.env` file is in the repo.
2. In Vercel: Project > Settings > Environment Variables: add every value from `.env.example` (leave `CLIENT_URL` empty). Redeploy.
3. In MongoDB Atlas > Network Access: allow `0.0.0.0/0` (Vercel has no fixed IP).
4. Open `https://hackerkpk.com/api/health`. It shows which settings are present (never their values) and whether MongoDB connects. The trainings are created automatically on the first visit.
5. Register on your site with the `ADMIN_EMAIL` address and confirm the email. That account becomes admin automatically.
6. After everything works, change your Atlas database password and update `MONGODB_URI` in Vercel. Yes, that is the right thing to do, because the old password was shared in a chat.

## Payments
- **JazzCash / Easypaisa / bank transfer (works now):** enter your numbers in **Admin > Settings** (no redeploy needed; env vars `PAY_*` also work). The methods then appear on every training page. Until you add numbers, students see a "Request payment details" button and you get the request in Admin > Messages. The student sends the exact amount, enters the transaction ID, and you approve it in **Admin > Payments** after checking your app. No merchant approval needed. Automatic JazzCash / Easypaisa checkout needs merchant credentials from them; when you have a sandbox ID and key, it can be added.
- **PayPal (Coming Soon until owner completes representative onboarding and a live payment test):** create a REST app at developer.paypal.com > Apps & Credentials. Put `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET` in the environment. `PAYPAL_ENV=sandbox` is test money, `live` is real money. PayPal cannot charge PKR, so prices are converted to USD with `PKR_PER_USD`. This exchange rate must be explicitly configured and kept current; checkout refuses to start if it is missing. A PayPal "hosted button" has one fixed price, so this project uses the Orders API (price always read from the database).
- **Stripe (Coming Soon until account verification, supported currency and a live payment test are confirmed):** set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`; configure webhook `https://hackerkpk.com/api/payments/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. The server reads prices from MongoDB and the webhook checks paid status, course ID, exact amount and PKR currency before activating enrollment. A live Stripe account must have completed onboarding, enabled card payments, and an attached payout bank account before real charges can be accepted. Confirm PKR presentment is enabled for the account in Stripe Dashboard before enabling this method.

## Supabase (login, Google, profiles, photos)
1. **SQL:** run the file in `supabase/migrations/` once (SQL Editor). It creates `profiles` (with row level security, created automatically at sign-up) and a public `avatars` bucket where each student can only write inside their own folder.
2. **Auth > URL Configuration:** Site URL `https://hackerkpk.com`; add Redirect URLs `https://hackerkpk.com/**`, `https://hackerkpk.com/reset` and `http://localhost:5173/**`.
3. **Auth > Providers > Google:** enable it and paste a Google OAuth Client ID and Secret (Google Cloud Console > Credentials > OAuth client, type Web). In Google Console add the redirect URI shown in Supabase (`https://iikonyvojyoqkefibqlk.supabase.co/auth/v1/callback`).
4. **Auth > Email:** keep "Confirm email" ON. For many emails, add your own SMTP (Supabase's built-in email sender is limited to a few emails per hour).
5. Put `SUPABASE_URL` and `SUPABASE_ANON_KEY` (publishable key) in the environment. Never put the `service_role` / secret key in this project or in the browser.

How data is split: MongoDB keeps trainings, enrollments, payments, certificates and roles. Supabase keeps who you are (login), profile and photos. The server checks the Supabase login token on every request and links it to the MongoDB student.

## Admin portal (/admin)
Overview (students, new signups, payments, database size) · Trainings (price, schedule, content, video/Drive links, projects) · Students (search, manual enroll) · Projects (approve / reject, start / complete internship) · Hackers (public profile and marketing consent captured; applications stay hidden until admin approval) · Payments · Messages (Contact form).

## Limits to know (free tiers)
- **MongoDB Atlas free (M0):** 512 MB storage, about 500 connections, about 100 operations per second. Student, enrollment and certificate records are tiny, so storage fits many thousands of students. The first limit you hit is traffic (operations per second) when many students are active at once. Upgrade the cluster before a big launch. Do not store videos in MongoDB; use links (YouTube unlisted, Google Drive, Vimeo).
- **Vercel Hobby plan is for personal, non-commercial use.** A paid training site is commercial, so plan to use the Pro plan. Check current limits at vercel.com/docs/plans/hobby.
- **Supabase free plan:** about 500 MB database, 1 GB file storage and a monthly cap on active users. As far as I know, free projects are paused after a week without activity, so open the site regularly or upgrade before launch. Check current numbers on supabase.com/pricing.
- PayPal and Stripe take a fee per payment.

## Security notes
- `.env` is never committed. Rotate any password or key that was ever pasted into a chat.
- Passwords never touch our server: Supabase Auth handles them, including email confirmation and password reset.
- Admin = `ADMIN_EMAIL`, and only after that email is confirmed. Ids and inputs are validated, admin routes are protected, PayPal payments are verified on the server.
- Row level security is on for `profiles` and avatar storage.

## Logo
`client/public/logo.png` is made from your clean `hackerkpk_logo.jpg` (white on transparent). Replace it with a licensed file if you get one.


## Launch status and deferred items
- PayPal, Stripe, JazzCash and Easypaisa are displayed as **COMING SOON**. Checkout initiation is server-disabled unless `PAYMENTS_LIVE_ENABLED=true` is deliberately set after merchant onboarding, provider credentials, webhook setup and successful live payment/refund tests.
- The public Hackers page accepts profile applications with separate explicit consent for website display and promotional mentions. Submissions remain private until reviewed and approved by an administrator. No mentor name, endorsement, syllabus contribution or signature is implied by an application.
- Hacker KPK certificate signatures / mentor co-signatures are intentionally deferred until mentors have formally agreed and a verifiable signature process is designed. Current certificates remain issued by Hacker KPK only.
