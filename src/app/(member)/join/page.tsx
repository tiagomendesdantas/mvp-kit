import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { subscribeAction } from "@/app/actions/member";
import { SubmitButton } from "@/components/form-bits";
import { db } from "@/db";
import { getSubscription, isActive } from "@/lib/club/membership";
import { requireUser } from "@/lib/dal";
import { billingMode, env } from "@/lib/env";

export const metadata: Metadata = { title: "Membership" };

const INCLUDED = [
  "Every perk from every partner, counted for you",
  "A digital card with your photo",
  "Fresh counts each time your month renews",
  "Cancel any time and keep the card until the month ends",
];

export default async function JoinPage() {
  const user = await requireUser();
  if (isActive(await getSubscription(db, user.id), new Date())) redirect("/app");

  return (
    <main>
      <p className="eyebrow">Step 2 of 2</p>
      <h1 className="mt-3 text-[38px] leading-tight">One membership, month by month</h1>
      <div className="sheet mt-7 p-6">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-[52px] leading-none text-club">{env.PLAN_PRICE_LABEL}</span>
          <span className="text-muted">a month</span>
        </div>
        <ul className="mt-5 space-y-2.5 text-[15px]">
          {INCLUDED.map((line) => (
            <li key={line} className="flex gap-3">
              <span aria-hidden className="mt-[7px] h-2 w-2 shrink-0 rounded-full bg-stamp" />
              {line}
            </li>
          ))}
        </ul>
        <form action={subscribeAction} className="mt-6">
          <SubmitButton>Start my membership</SubmitButton>
        </form>
        <p className="mt-3 text-center text-[13px] text-muted">
          {billingMode === "stripe"
            ? "Payment is taken securely by Stripe."
            : "This is a demonstration: no payment is taken."}
        </p>
      </div>
    </main>
  );
}
