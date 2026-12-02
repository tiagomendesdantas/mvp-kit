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
- [ ] 11b. Deploy the demo and check it live (needs the owner's Vercel login; see below)

## Needs the owner

- [ ] Stripe test keys and price id (until then the demo runs on demo billing)
- [ ] Vercel and Neon logins for the deploy, if the CLI is not already signed in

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
