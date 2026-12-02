import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1).default("postgres://kit:kit@localhost:54329/kit"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_ID: z.string().optional(),
  PLAN_PRICE_LABEL: z.string().default("£12"),
  PLAN_PRICE_CENTS: z.coerce.number().int().nonnegative().default(1200),
  // Shown at the top of the member pages. Used by the public demo to tell visitors the PINs.
  DEMO_NOTICE: z.string().optional(),
});

const blankToUndefined = (v: string | undefined) => (v && v.trim() !== "" ? v : undefined);

// On Vercel the production address is known to the platform, so APP_URL need not be set by hand.
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined;

export const env = schema.parse({
  DATABASE_URL: blankToUndefined(process.env.DATABASE_URL),
  APP_URL: blankToUndefined(process.env.APP_URL) ?? vercelUrl,
  STRIPE_SECRET_KEY: blankToUndefined(process.env.STRIPE_SECRET_KEY),
  STRIPE_WEBHOOK_SECRET: blankToUndefined(process.env.STRIPE_WEBHOOK_SECRET),
  STRIPE_PRICE_ID: blankToUndefined(process.env.STRIPE_PRICE_ID),
  PLAN_PRICE_LABEL: blankToUndefined(process.env.PLAN_PRICE_LABEL),
  PLAN_PRICE_CENTS: blankToUndefined(process.env.PLAN_PRICE_CENTS),
  DEMO_NOTICE: blankToUndefined(process.env.DEMO_NOTICE),
});

/**
 * Stripe is used only when all three values are present. Otherwise the app runs on demo
 * billing, so demo billing can never be active alongside real Stripe keys.
 */
export const stripeConfigured = Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET && env.STRIPE_PRICE_ID);
export const billingMode: "stripe" | "demo" = stripeConfigured ? "stripe" : "demo";
