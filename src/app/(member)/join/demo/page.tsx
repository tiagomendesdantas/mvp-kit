import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { demoSubscribeAction } from "@/app/actions/member";
import { SubmitButton } from "@/components/form-bits";
import { requireUser } from "@/lib/dal";
import { billingMode, env } from "@/lib/env";

export const metadata: Metadata = { title: "Demo checkout" };

/** Stands where Stripe Checkout would be when no Stripe keys are configured. */
export default async function DemoCheckoutPage() {
  await requireUser();
  if (billingMode !== "demo") redirect("/join");

  return (
    <main>
      <p className="eyebrow">Demo checkout</p>
      <h1 className="mt-3 text-[34px] leading-tight">No card needed here</h1>
      <div className="sheet mt-6 space-y-4 p-6 text-[15px]">
        <p>
          This copy of the club runs on <strong>demo billing</strong>. No payment details are asked for and no money
          moves. With Stripe keys configured, this step is Stripe Checkout instead.
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 border-y border-line py-4">
          <dt className="text-muted">Plan</dt>
          <dd>Corner Club membership</dd>
          <dt className="text-muted">Price</dt>
          <dd>{env.PLAN_PRICE_LABEL} a month (not charged)</dd>
          <dt className="text-muted">Starts</dt>
          <dd>Now, for one month</dd>
        </dl>
        <form action={demoSubscribeAction}>
          <SubmitButton>Start the demo membership</SubmitButton>
        </form>
        <Link href="/join" className="block text-center text-[14px] text-muted underline underline-offset-4">
          Go back
        </Link>
      </div>
    </main>
  );
}
