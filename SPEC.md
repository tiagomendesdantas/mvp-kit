# MVP Kit: spec

A reusable base for small paid-membership products, with one complete example built on it.
Decided with the owner on 2026-12-01: Next.js + Postgres, a members' club as the example,
public repository with a demo on free tiers.

## Why it exists

Small founders on Upwork keep asking for the same first version: sign-up, profiles, a monthly
payment and one simple core flow. The evidence so far is thin and low-budget (four postings,
US$ 5 to 250), so the kit earns its place by cutting delivery time to days and by being a
working thing to point at, not by those four jobs.

## The example: Corner Club

A neighbourhood members' club. Members pay a monthly fee and get perks at local partner
businesses. Each member has a digital card with their photo. Limited perks are redeemed in the
app in front of staff and counted per billing month; renewal starts a fresh count.

## What is in scope

| Area | Behaviour |
|---|---|
| Accounts | Sign up and log in with email and password. Sessions in an HTTP-only cookie. Roles: member, admin. |
| Profile | Name and photo. The photo is re-encoded on the server (512 px JPEG) and stored in Postgres. |
| Subscription | One monthly plan. Stripe Checkout, webhook-driven state, Stripe customer portal. A clearly labelled demo billing provider stands in when no Stripe keys are set. |
| Member card | Photo, name, member number, status, valid-through date, and a live clock so a screenshot is obviously stale. |
| Perks | Partner, title, description, optional monthly limit. Members see what is left this period and when it resets. |
| Redemption | Staff type the partner's PIN on the member's phone. The server checks membership, PIN and limit in one transaction and records the redemption. Five wrong PINs in 15 minutes locks that partner for the member. |
| Renewal | Counts are per billing period, keyed by the period start that the billing provider reports. Nothing is deleted on renewal; history stays. |
| Admin | Overview numbers, members, partners and perks (create, edit, deactivate), redemption log, and in demo billing a button that advances a member to the next period. |

## Out of scope for now

Password reset and email verification (need an email provider), Google sign-in, multiple
plans, annual billing, proration, taxes, refunds from the admin, staff accounts and QR
scanning, native apps, and internationalisation. The README lists these as not included.

## Rules that must hold

1. A redemption is recorded only if, at that moment, the member has an active subscription,
   the PIN is the partner's, and the count for the current period is below the perk's limit.
2. Two simultaneous taps cannot both pass a limit of one.
3. Processing the same billing event twice changes nothing.
4. A webhook without a valid Stripe signature is rejected.
5. A member never sees or changes another member's data; admin pages require the admin role
   on the server, not only hidden links.
6. Demo billing is never active when Stripe keys are configured.

## Stack

Next.js 16 (App Router, TypeScript), Auth.js v5, Drizzle ORM, Postgres (Docker locally, Neon
in the demo), Stripe, Tailwind 4, Vitest with PGlite for the domain rules, Playwright for the
end-to-end path.

## How it is verified

- Vitest: every rule above, against a real Postgres engine in memory (PGlite).
- Playwright: sign up, add photo, subscribe (demo billing), see the card, redeem with PIN, hit
  the limit, renew, count resets; admin pages; access control.
- Typecheck, lint and production build in CI.
