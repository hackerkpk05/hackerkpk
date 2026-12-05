# HACKER KPK - Code

Become Hacker KPK. A learning platform (LMS): React + Express + MongoDB for the learning data, Supabase for login (email, Google, password reset), profiles and photo storage. 3 trainings, projects, internship, verified certificates, PayPal + Stripe payments and an admin portal.

## Trainings (final)
| Training | Price | Includes |
|---|---|---|
| Hacker Essentials (Core Hacker) | 9,300 PKR | Training + certificate |
| Offensive Hacker (Advanced Hacker) | 11,300 PKR | Training + certificate + projects |
| Red Team Hacker (Principal Hacker) | 14,300 PKR | Training + certificate + live projects + Bug Bounty + internship + internship certificate |

Only 9,300 / 11,300 / 14,300 are accepted (database schema and admin both reject other prices). Schedule, course content and hacker profiles show "coming soon / under work" until you add them in **Admin**.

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
3. `npm install` then `npm run seed` (creates the 3 trainings).
4. `npm run dev` (API on :5000). In another terminal: `cd client && npm install && npm run dev` (site on :5173).

## Deploy: GitHub -> Vercel -> hackerkpk.com
1. Upload this folder to GitHub. `.env` is in `.gitignore`, so your passwords stay private. Double-check no `.env` file is in the repo.
2. In Vercel: Project > Settings > Environment Variables: add every value from `.env.example` (leave `CLIENT_URL` empty). Redeploy.
3. In MongoDB Atlas > Network Access: allow `0.0.0.0/0` (Vercel has no fixed IP).
4. Run the seed once from your computer (`npm run seed` with your `.env`). This creates the trainings.
5. Register on your site with the `ADMIN_EMAIL` address and confirm the email. That account becomes admin automatically.
6. After everything works, change your Atlas database password and update `MONGODB_URI` in Vercel. Yes, that is the right thing to do, because the old password was shared in a chat.

## Payments
- **PayPal** (works now): create a REST app at developer.paypal.com > Apps & Credentials. Put `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET` in the environment. Use `PAYPAL_ENV=sandbox` for tests (fake money) and `live` for real money. PayPal cannot charge PKR, so the PKR price is converted to USD with `PKR_PER_USD` (change it when the rate moves). The price is always read from the database on the server.
- A PayPal "hosted button" has one fixed price, so it cannot serve 3 different trainings with automatic access. This project uses the Orders API instead.
- **Stripe** (optional): set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`; webhook endpoint is `https://hackerkpk.com/api/payments/webhook` (event `checkout.session.completed`). Until the keys exist the site shows "COMING SOON".
- **JazzCash / Easypaisa**: shown as "COMING SOON". Until approved, take payment yourself and use **Admin > Students > Enroll** to give access.

## Supabase (login, Google, profiles, photos)
1. **SQL:** run the file in `supabase/migrations/` once (SQL Editor). It creates `profiles` (with row level security, created automatically at sign-up) and a public `avatars` bucket where each student can only write inside their own folder.
2. **Auth > URL Configuration:** Site URL `https://hackerkpk.com`; add Redirect URLs `https://hackerkpk.com/**`, `https://hackerkpk.com/reset` and `http://localhost:5173/**`.
3. **Auth > Providers > Google:** enable it and paste a Google OAuth Client ID and Secret (Google Cloud Console > Credentials > OAuth client, type Web). In Google Console add the redirect URI shown in Supabase (`https://iikonyvojyoqkefibqlk.supabase.co/auth/v1/callback`).
4. **Auth > Email:** keep "Confirm email" ON. For many emails, add your own SMTP (Supabase's built-in email sender is limited to a few emails per hour).
5. Put `SUPABASE_URL` and `SUPABASE_ANON_KEY` (publishable key) in the environment. Never put the `service_role` / secret key in this project or in the browser.

How data is split: MongoDB keeps trainings, enrollments, payments, certificates and roles. Supabase keeps who you are (login), profile and photos. The server checks the Supabase login token on every request and links it to the MongoDB student.

## Admin portal (/admin)
Overview (students, new signups, payments, database size) · Trainings (price, schedule, content, video/Drive links, projects) · Students (search, manual enroll) · Projects (approve / reject, start / complete internship) · Hackers (hidden until "Public" is ticked) · Payments · Messages (Contact form).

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
