# WorkFind: where the project stands

Updated 2 January 2027. WorkFind connects customers in Sri Lanka with local service providers.

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 and Supabase (database, login, file storage, live updates).

## What works

- **Public pages:** home, browse and search, categories, districts, provider and service pages, help and legal pages.
- **Customers:** post jobs with photos, compare and accept quotations, messages, enquiries, saved providers, reviews, own details.
- **Providers:** ask to be verified, find jobs in their trade, send and change quotations, answer enquiries, messages, add services with photos, opening hours, business profile, results.
- **Admins:** approve services, verify providers, check reviews and reports, suspend accounts, edit categories, results, and a history of every decision.
- **Everyone:** notifications, and reporting a provider, service or review.

All pages read the real database, so Browse stays empty until the first service is approved. During development, if the database can't be reached, the public pages show sample services and say so.

## Rules worth knowing

- Only verified providers see jobs, and only in their own trades.
- A service is public after an admin approves it. Changing its name, description, category or main photo sends it back for approval.
- A provider sends one quotation per job. It can be changed until the customer answers.
- Customers review a provider after marking the job as done, and an admin publishes the review.
- The database enforces these rules itself (`supabase/migrations/`), not only the pages.

## Checked

Type check, lint and production build pass. 20 unit tests pass. 50 database access tests in `tests/rls-policies.test.ts` are skipped because they need a local Supabase.

The dashboards were tried against a stand-in database with made-up rows, not with real accounts.

## Before launch

1. Try sign-up, login, photo uploads and live chat with real accounts.
2. Set up your own email sender in Supabase. The built-in one only reaches the project's team, a few emails an hour.
3. Add the site's addresses to the redirect list in Supabase, and set `NEXT_PUBLIC_APP_URL` to the real address.
4. Make the first admin. Sign up, then run this in the Supabase SQL editor: `UPDATE profiles SET role = 'admin' WHERE email = '<your email>';`

## Not built

Online payments, provider replies to reviews, days off in opening hours, email or SMS alerts, Sinhala and Tamil pages.

## Setting it up

See `SUPABASE_SETUP.md` and `docs/`.
