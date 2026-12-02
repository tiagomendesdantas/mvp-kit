# MVP Kit

**Full-stack web app · subscriptions with Stripe · authentication and roles · Postgres · tested end to end**

[![CI](https://github.com/tiagomendesdantas/mvp-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/tiagomendesdantas/mvp-kit/actions/workflows/ci.yml)

**Live demo:** https://mvp-kit-red.vercel.app

A base for small paid-membership products: accounts, profiles with a photo, one monthly
subscription, and an admin area. It comes with one complete example built on top of it,
**Corner Club**, a neighbourhood members' club where perks are redeemed in front of staff and
counted per billing month.

The businesses, members and numbers in the demo are invented.

| Member card and perks | Redeeming at the counter | Admin overview |
|---|---|---|
| ![Member card with perks](docs/screenshots/member-card.png) | ![Redemption stamp](docs/screenshots/redeem-stamp.png) | ![Admin overview](docs/screenshots/admin-overview.png) |

## Try the demo

https://mvp-kit-red.vercel.app

1. Create an account. Any invented email works: no email is sent, and no payment details are
   asked for, because the demo runs on demo billing.
2. Start the membership and open a perk.
3. Tap "I am at the counter" and type the partner's PIN: Tide & Bean `4821`, Stillwater Yoga
   `7350`, Flour & Salt Bakery `2096`, North Lane Books `6114`.

The demo database is shared and may be reset at any time. The admin area is closed to
visitors; the third screenshot above shows it.

## What this project covers

| Area | What is in the repository | Where to look |
|---|---|---|
| Accounts and roles | Email and password sign-up and login (Auth.js v5), member and admin roles read from the database on every request | [`src/auth.ts`](src/auth.ts), [`src/lib/dal.ts`](src/lib/dal.ts) |
| Subscriptions | Stripe Checkout, a signature-verified webhook, the customer portal, and local subscription state that converges on Stripe's | [`src/lib/billing/`](src/lib/billing), [`src/app/api/stripe/webhook/route.ts`](src/app/api/stripe/webhook/route.ts) |
| Demo billing | A labelled stand-in provider used only when no Stripe keys are set, so the app runs end to end without an account | [`src/lib/club/demo-billing.ts`](src/lib/club/demo-billing.ts), [`src/lib/env.ts`](src/lib/env.ts) |
| Usage limits per billing period | Perk redemptions counted per period, with the limit check and the write in one locked transaction | [`src/lib/club/perks.ts`](src/lib/club/perks.ts) |
| File upload | Profile photo resized in the browser, re-encoded on the server, stored in Postgres, served by an authenticated route | [`src/app/actions/member.ts`](src/app/actions/member.ts), [`src/app/api/avatar/[userId]/route.ts`](src/app/api/avatar/%5BuserId%5D/route.ts) |
| Admin | Overview numbers, members, partners and perks, redemption log | [`src/app/(admin)/admin/`](src/app/%28admin%29/admin) |
| Tests | 25 rule tests on an in-memory Postgres engine (PGlite), a ten-way concurrency test on a Postgres server, 4 browser tests of the whole path | [`tests/`](tests), [`e2e/`](e2e) |

**What has not been run yet:** the calls that need a live Stripe account (creating a Checkout
session, opening the portal, confirming a session on return). The webhook signature check and
the subscription state handling behind them are covered by tests with Stripe's own test
helpers, and the demo runs on demo billing.

## How Corner Club works

1. **Join.** Create an account, then subscribe for the month.
2. **Carry the card.** The card shows the member's photo, number and valid-through date. Its
   clock keeps running, so a screenshot is visibly out of date.
3. **Use a perk.** The member hands the phone to staff, who type the partner's PIN. The server
   checks the membership, the PIN and the limit together and records the redemption.
4. **Renew.** Counts belong to a billing period. When the provider reports a new period the
   count starts again, and nothing is deleted.

## Rules the code enforces

Each rule has a test with the same wording in [`tests/club.test.ts`](tests/club.test.ts),
[`tests/stripe.test.ts`](tests/stripe.test.ts) or [`e2e/club.spec.ts`](e2e/club.spec.ts).

| Rule | How |
|---|---|
| A redemption needs an active subscription, the partner's PIN, and room under the limit | One transaction in `redeemPerk` |
| Two taps at the same instant cannot both pass a limit of one | The transaction locks the member's subscription row first; tested with ten simultaneous requests on Postgres |
| Five wrong PINs in 15 minutes lock that partner for that member | Attempts are recorded, right or wrong |
| The same billing event delivered twice changes nothing | Event ids are claimed in the same transaction that applies the change |
| Events that arrive late or out of order end in the right state | The handler re-reads the subscription from Stripe instead of trusting the event's copy |
| A webhook without a valid signature is rejected | `stripe.webhooks.constructEvent` on the raw body |
| Members see only their own data; admin pages need the admin role | Checked on the server in every page, action and route |
| Demo billing cannot be active alongside Stripe keys | One switch in `src/lib/env.ts` |

## Run it

Requires Node 20.9 or later and Docker.

```bash
npm install
cp .env.example .env.local          # then set AUTH_SECRET:  npx auth secret
npm run db:up                       # Postgres in Docker, port 54329
npm run db:migrate
SEED_ADMIN_PASSWORD='choose-a-long-one' npm run db:seed   # admin account, partners, perks
npm run db:demo                     # optional: invented members for the admin pages
npm run dev
```

Partner PINs created by the seed: Tide & Bean `4821`, Stillwater Yoga `7350`, Flour & Salt
Bakery `2096`, North Lane Books `6114`.

### Tests

```bash
npm test                                            # rules, on PGlite (Postgres in memory)
TEST_DATABASE_URL=postgres://kit:kit@localhost:54329/kit npm test    # adds the concurrency test
npm run test:e2e                                    # builds, starts and drives the app in a browser
```

### Turning on Stripe

Set `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` (a recurring monthly price) and
`STRIPE_WEBHOOK_SECRET`, and point a webhook at `/api/stripe/webhook` for
`checkout.session.completed` and the `customer.subscription.*` events. With all three set,
demo billing switches itself off.

### Deploying

The demo runs on Vercel with a Neon Postgres database. `npm run vercel-build` applies the
migrations and then builds, so a deployment needs `DATABASE_URL` and `AUTH_SECRET` set, plus
the three Stripe variables to take payments. Seed once with `npm run db:seed` pointed at that
database.

## Not included

Password reset and email verification (they need an email provider), social sign-in, login
rate limiting, more than one plan, annual billing, taxes, refunds from the admin, staff
accounts or QR scanning, and translations. The interface has one light theme.

## Stack

Next.js 16 (App Router, cache components), TypeScript, Auth.js v5, Drizzle ORM, Postgres,
Stripe, Tailwind CSS 4, Vitest with PGlite, Playwright. Fonts (Fraunces, Instrument Sans, IBM
Plex Mono) are downloaded at build time and served by the app.

The specification is in [`SPEC.md`](SPEC.md).
