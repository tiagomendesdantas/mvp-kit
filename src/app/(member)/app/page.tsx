import type { Metadata } from "next";
import Link from "next/link";
import { MemberCard } from "@/components/member-card";
import { PerkTicket } from "@/components/perk-ticket";
import { db } from "@/db";
import { confirmCheckout } from "@/lib/billing";
import { getSubscription, isActive } from "@/lib/club/membership";
import { listPerksForMember } from "@/lib/club/perks";
import { requireUser } from "@/lib/dal";

export const metadata: Metadata = { title: "Your card" };

const dayMonth = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

export default async function MemberHome({ searchParams }: PageProps<"/app">) {
  const user = await requireUser();
  const query = await searchParams;
  if (typeof query.session_id === "string") {
    // Back from Stripe Checkout: apply the subscription now rather than wait for the webhook.
    await confirmCheckout(user, query.session_id).catch(() => {});
  }
  const now = new Date();
  const sub = await getSubscription(db, user.id);
  const active = isActive(sub, now);
  const perks = await listPerksForMember(db, user.id, now);
  const firstName = user.name.split(/\s+/)[0] || "there";
  const resetLabel = active ? `on ${dayMonth(sub.currentPeriodEnd)}` : "";

  return (
    <main className="space-y-7">
      {query.joined ? (
        <p className="rounded-xl border border-club/25 bg-club-soft px-4 py-3 text-[15px] text-club-deep" role="status">
          Welcome to the club, {firstName}. Your card is live.
        </p>
      ) : null}

      <MemberCard
        name={user.name}
        memberNo={user.memberNo}
        photoUrl={user.photoUrl}
        validThrough={active ? sub.currentPeriodEnd.toISOString() : null}
        active={active}
      />

      {!active ? (
        <section className="sheet p-5">
          <h2 className="text-[22px]">{sub ? "Your membership has ended" : "Your card is not active yet"}</h2>
          <p className="mt-1.5 text-[15px] text-muted">Join for the month to use the perks below.</p>
          <Link href="/join" className="btn-primary mt-4">
            {sub ? "Rejoin the club" : "Choose the membership"}
          </Link>
        </section>
      ) : null}

      {active && !user.photoUrl ? (
        <Link href="/app/account" className="sheet flex items-center justify-between gap-4 p-4 hover:border-club">
          <span className="text-[15px]">
            <strong className="font-semibold">Add your photo.</strong>{" "}
            <span className="text-muted">Staff check it against your face when you use a perk.</span>
          </span>
          <span aria-hidden>→</span>
        </Link>
      ) : null}

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[24px]">Your perks</h2>
          {active ? <span className="text-[13px] text-muted">Counts start again {resetLabel}</span> : null}
        </div>
        {perks.length === 0 ? (
          <p className="sheet p-5 text-[15px] text-muted">No perks are available right now.</p>
        ) : (
          <ul className="space-y-3">
            {perks.map((p) => (
              <li key={p.id}>
                <PerkTicket perk={p} canRedeem={active} resetLabel={resetLabel} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
