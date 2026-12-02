import type { Metadata } from "next";
import Link from "next/link";
import { logOutAction } from "@/app/actions/auth";
import { demoCancelAction, manageBillingAction } from "@/app/actions/member";
import { SubmitButton } from "@/components/form-bits";
import { NameForm, PhotoUploader } from "@/components/profile-forms";
import { db } from "@/db";
import { getSubscription, isActive } from "@/lib/club/membership";
import { requireUser } from "@/lib/dal";
import { billingMode } from "@/lib/env";

export const metadata: Metadata = { title: "Account" };

const longDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function AccountPage() {
  const user = await requireUser();
  const sub = await getSubscription(db, user.id);
  const active = isActive(sub, new Date());

  return (
    <main className="space-y-6">
      <h1 className="text-[34px] leading-tight">Account</h1>

      <section className="sheet space-y-5 p-5">
        <h2 className="text-[20px]">Your card</h2>
        <PhotoUploader photoUrl={user.photoUrl} name={user.name} />
        <NameForm name={user.name} />
        <p className="text-[14px] text-muted">Signed in as {user.email}</p>
      </section>

      <section className="sheet p-5">
        <h2 className="text-[20px]">Membership</h2>
        {active ? (
          <>
            <p className="mt-2 text-[15px]">
              Active.{" "}
              {sub.cancelAtPeriodEnd
                ? `It ends on ${longDate(sub.currentPeriodEnd)} and will not renew.`
                : `It renews on ${longDate(sub.currentPeriodEnd)}.`}
            </p>
            {billingMode === "stripe" ? (
              <form action={manageBillingAction} className="mt-4">
                <SubmitButton className="btn-quiet">Manage payment or cancel</SubmitButton>
              </form>
            ) : (
              <form action={demoCancelAction} className="mt-4">
                <SubmitButton className="btn-danger">Cancel the demo membership</SubmitButton>
                <p className="mt-2 text-[13px] text-muted">Demo billing: cancelling here ends access straight away.</p>
              </form>
            )}
          </>
        ) : (
          <>
            <p className="mt-2 text-[15px] text-muted">{sub ? "Your membership has ended." : "You have not joined yet."}</p>
            <Link href="/join" className="btn-primary mt-4">
              {sub ? "Rejoin the club" : "Choose the membership"}
            </Link>
          </>
        )}
      </section>

      {user.role === "admin" ? (
        <Link href="/admin" className="sheet block p-5 font-semibold hover:border-club">
          Open the club admin →
        </Link>
      ) : null}

      <form action={logOutAction}>
        <SubmitButton className="btn-quiet w-full">Log out</SubmitButton>
      </form>
    </main>
  );
}
