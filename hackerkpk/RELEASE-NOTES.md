# HACKER KPK - Code — review notes

## Changes in this review
- Hardened PayPal capture verification to require the exact server-calculated USD amount, and removed the stale default exchange rate so PayPal checkout requires an explicitly configured `PKR_PER_USD`.
- Hardened Stripe webhook fulfilment: requires a valid webhook signature, a paid one-time Checkout Session, valid MongoDB IDs, a published course, and an exact match between the server-side course price and the received PKR amount before activating an enrollment.
- Handles both `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
- Added environment-presence diagnostics for Stripe secret/webhook configuration and PayPal live-vs-sandbox mode to `/api/health`. Values are never returned.
- Clarified the architecture: MongoDB/Mongoose is the LMS data store; Supabase currently handles authentication and profile/avatar features.

## Checks completed
- Node.js syntax check passed for all server and API JavaScript files.
- Full frontend production build was not completed in this environment because dependency installation timed out. Do not treat this archive as fully build-verified.
- No real card or PayPal transaction was run.

## Live payment blockers found
- The connected Stripe live account is not yet enabled to accept charges or payouts. Card payments capability is inactive, onboarding is incomplete, and Stripe lists outstanding account requirements. Finish the Stripe Dashboard onboarding, provide the requested verification document, add a payout bank account, accept the required terms, and wait for Stripe approval.
- The Vercel project `hackerkpk` currently has no environment variables configured. It therefore cannot connect to MongoDB, Supabase Auth, PayPal, or Stripe in production until the required values are added.
- The PayPal ChatGPT connector connection does not automatically supply PayPal REST app credentials to this website. The website needs its own PayPal REST Client ID and Secret in Vercel. Use live credentials only after completing PayPal merchant setup.

## Before public launch
1. Configure all required environment variables in Vercel using `.env.example` as the checklist; never commit `.env`.
2. Run the Supabase SQL migration and configure Supabase Auth URLs and Google OAuth if Google sign-in is wanted.
3. Configure MongoDB Atlas network access, credentials, backups and production sizing.
4. Configure PayPal live REST credentials and test a real low-value transaction/refund.
5. Complete Stripe onboarding and verify PKR presentment availability in the Stripe Dashboard; configure the production webhook for `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
6. Test registration, login, password reset, course enrolment, lesson progress, quizzes, project submission/approval, internship flow, certificate issuance/verification, admin permissions, payment retries and refunds.
7. Review database indexes, rate limits, RLS/storage policies, privacy policy, terms, refund policy and local tax obligations.

This review intentionally does not claim the website is production-ready or that real payments are enabled.
