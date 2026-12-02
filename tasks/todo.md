# Plan

Decisions (owner, 2026-12-01): Next.js + Postgres; members' club example; public repo with a
free-tier demo (Vercel + Neon, Stripe in test mode).

## Build order

- [x] 1. Data model and migrations (users, avatars, subscriptions, billing events, partners, perks, redemptions, PIN attempts)
- [x] 2. Club rules with tests: membership status, per-period counts, redemption transaction, PIN lockout, billing snapshot and idempotency
- [x] 3. First visible page: landing and the member card, with the club's own look
- [x] 4. Accounts: sign up, log in, log out, route protection, roles
- [x] 5. Profile photo upload and serving
- [x] 6. Billing: provider interface, demo provider, Stripe Checkout + webhook + portal
- [x] 7. Member app: card, perks, redemption flow, account
- [x] 8. Admin: overview, members, partners and perks, redemptions, demo renewal
- [x] 9. End-to-end test of the whole path; access-control tests
- [x] 10. README with labels, screenshots, what is and is not included; CI
- [x] 11a. Publish the repository: https://github.com/tiagomendesdantas/mvp-kit (public), CI green on the first push
- [x] 11b. Demo deployed and checked live: https://mvp-kit-red.vercel.app (Vercel + Neon free tier, demo billing)

## Needs the owner

- [ ] Stripe test keys and price id (until then the demo runs on demo billing)
- [x] Vercel login for the deploy (done 2026-12-01; Neon was provisioned through Vercel)
- [ ] A license for the repository (there is none yet)

## Review (2026-12-01)

Built and verified locally: 25 rule tests (PGlite) plus the ten-way concurrency test on
Postgres, 4 browser tests against the production build, typecheck, lint and build clean.

Found along the way and fixed:
- After a redemption the page re-rendered and replaced the confirmation stamp with the
  "used up" notice. The panel now stays mounted and owns all its states.
- On the production server Auth.js drew random values during a prerender pass and Next.js
  logged errors that sometimes stopped a page refreshing. `getCurrentUser` now calls
  `connection()` first; the server log is clean in the test runs since.

Not verified: the calls that need a live Stripe account (Checkout, portal, confirm on return).

## Live demo check (2026-12-01)

Run against https://mvp-kit-red.vercel.app with `E2E_BASE_URL` set: the join, photo, wrong
PIN, redemption and used-up path passed, and so did the access-control test (signed-out and
member-level requests to admin pages, the avatar route, the webhook without Stripe keys).
Admin login and the overview page were checked by hand in a browser. The production log
showed no errors and no 5xx responses for the period. The account the test created was
removed afterwards; the 18 invented members from `npm run db:demo` are untouched.

Not run against the live demo: the admin test that adds a partner and a perk, because it
would leave test records on a public page. It passes in CI.
