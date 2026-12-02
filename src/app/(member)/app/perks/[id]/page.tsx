import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Stamps } from "@/components/perk-ticket";
import { RedeemPanel } from "@/components/redeem-panel";
import { db } from "@/db";
import { listPerksForMember } from "@/lib/club/perks";
import { getSubscription, isActive } from "@/lib/club/membership";
import { requireUser } from "@/lib/dal";

export const metadata: Metadata = { title: "Use a perk" };

export default async function PerkPage({ params }: PageProps<"/app/perks/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const now = new Date();
  const perk = (await listPerksForMember(db, user.id, now)).find((p) => p.id === id);
  if (!perk) notFound();
  const active = isActive(await getSubscription(db, user.id), now);

  return (
    <main className="space-y-6">
      <Link href="/app" className="block text-[14px] font-semibold text-muted hover:text-ink">
        ← Back to my card
      </Link>
      <div>
        <p className="eyebrow">{perk.partnerName}</p>
        <h1 className="mt-2 text-[34px] leading-tight">{perk.title}</h1>
        {perk.description ? <p className="mt-2 text-[16px] text-muted">{perk.description}</p> : null}
        {perk.monthlyLimit != null ? (
          <div className="mt-4 flex items-center gap-3">
            <Stamps limit={perk.monthlyLimit} used={perk.used} />
            <span className="text-[14px] text-muted">{perk.remaining} left this month</span>
          </div>
        ) : null}
      </div>
      <RedeemPanel
        perkId={perk.id}
        perkTitle={perk.title}
        partnerName={perk.partnerName}
        blocked={
          !active
            ? "Your membership is not active, so this perk cannot be used."
            : perk.remaining === 0
              ? "This perk has been used up for this month."
              : null
        }
      />
    </main>
  );
}
