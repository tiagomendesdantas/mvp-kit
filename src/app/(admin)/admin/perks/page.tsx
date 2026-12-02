import type { Metadata } from "next";
import { togglePartnerAction, togglePerkAction } from "@/app/actions/admin";
import { NewPartnerForm, NewPerkForm, PinForm } from "@/components/admin-forms";
import { db } from "@/db";
import { listPartnersWithPerks } from "@/lib/club/admin";
import { requireAdmin } from "@/lib/dal";

export const metadata: Metadata = { title: "Partners & perks" };

export default async function PerksAdminPage() {
  await requireAdmin();
  const partners = await listPartnersWithPerks(db);

  return (
    <main className="space-y-6">
      <h1 className="text-[34px] leading-tight">Partners &amp; perks</h1>
      <section className="sheet p-5">
        <h2 className="mb-4 text-[19px]">Add a partner</h2>
        <NewPartnerForm />
        <p className="mt-3 text-[13px] text-muted">
          Staff type the PIN on the member&rsquo;s phone to confirm a redemption. Only a scrambled form of it is stored,
          so it cannot be shown again; change it if it is forgotten.
        </p>
      </section>

      {partners.map((p) => (
        <section key={p.id} className={`sheet p-5 ${p.active ? "" : "opacity-70"}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[22px]">{p.name}</h2>
              <p className="eyebrow mt-1">
                {p.category || "Partner"} · {p.active ? "active" : "switched off"}
              </p>
            </div>
            <form action={togglePartnerAction.bind(null, p.id)}>
              <button className="rounded-full border border-line px-3 py-1.5 text-[13px] font-semibold hover:border-ink">
                {p.active ? "Switch off" : "Switch on"}
              </button>
            </form>
          </div>

          <ul className="mt-4 divide-y divide-line border-y border-line">
            {p.perks.length === 0 ? <li className="py-3 text-[14px] text-muted">No perks yet.</li> : null}
            {p.perks.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className={k.active ? "" : "text-muted line-through"}>
                  <span className="font-semibold">{k.title}</span>
                  <span className="text-muted"> · {k.monthlyLimit == null ? "no limit" : `${k.monthlyLimit} a month`}</span>
                  {k.description ? <div className="text-[13px] text-muted">{k.description}</div> : null}
                </div>
                <form action={togglePerkAction.bind(null, k.id)}>
                  <button className="rounded-full border border-line px-3 py-1.5 text-[13px] font-semibold hover:border-ink" aria-label={`${k.active ? "Switch off" : "Switch on"} ${k.title}`}>
                    {k.active ? "Switch off" : "Switch on"}
                  </button>
                </form>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-4">
            <NewPerkForm partnerId={p.id} partnerName={p.name} />
            <PinForm partnerId={p.id} partnerName={p.name} />
          </div>
        </section>
      ))}
    </main>
  );
}
