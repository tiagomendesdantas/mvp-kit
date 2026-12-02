import type { Metadata } from "next";
import { db } from "@/db";
import { overview } from "@/lib/club/admin";
import { requireAdmin } from "@/lib/dal";
import { billingMode, env } from "@/lib/env";

export const metadata: Metadata = { title: "Admin" };

const weekLabel = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="sheet p-5">
      <div className="text-[13px] text-muted">{label}</div>
      <div className="mt-1 font-display text-[34px] leading-none tabular-nums">{value}</div>
      {note ? <div className="mt-2 text-[12px] text-muted">{note}</div> : null}
    </div>
  );
}

export default async function AdminOverview() {
  await requireAdmin();
  const o = await overview(db, new Date());
  const currency = env.PLAN_PRICE_LABEL.replace(/[\d.,\s]/g, "");
  const monthly = ((o.activeMembers * env.PLAN_PRICE_CENTS) / 100).toLocaleString("en-GB", { maximumFractionDigits: 0 });
  const maxWeek = Math.max(1, ...o.signupsByWeek.map((w) => w.n));
  const maxPerk = Math.max(1, ...o.redemptionsByPerk.map((p) => p.n));

  return (
    <main className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[34px] leading-tight">Overview</h1>
        <span className="rounded-full border border-line px-3 py-1 font-mono text-[11px] tracking-[0.14em] text-muted uppercase">
          Billing: {billingMode === "stripe" ? "Stripe" : "demo, no payments"}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Members" value={String(o.members)} note={`${o.joinedLast7Days} joined in the last 7 days`} />
        <Tile label="Active memberships" value={String(o.activeMembers)} note="paid up and inside their month" />
        <Tile label="Monthly revenue at this price" value={`${currency}${monthly}`} note={`${o.activeMembers} × ${env.PLAN_PRICE_LABEL}`} />
        <Tile label="Redemptions, last 30 days" value={String(o.redemptionsLast30Days)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="sheet p-5">
          <h2 className="text-[19px]">New members per week</h2>
          <p className="text-[13px] text-muted">Weeks start on Monday (UTC).</p>
          <div className="mt-6 flex h-44 items-end gap-3 border-b border-muted/40" role="img" aria-label="New members per week, last eight weeks">
            {o.signupsByWeek.map((w) => (
              <div key={w.weekStart} className="flex flex-1 flex-col items-center justify-end gap-1" title={`Week of ${weekLabel(w.weekStart)}: ${w.n} new`}>
                <span className="text-[12px] font-semibold tabular-nums">{w.n}</span>
                <div className="w-full max-w-[24px] rounded-t-[4px] bg-club" style={{ height: `${(w.n / maxWeek) * 132}px`, minHeight: w.n ? 2 : 0 }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-3">
            {o.signupsByWeek.map((w) => (
              <span key={w.weekStart} className="flex-1 text-center text-[11px] text-muted">
                {weekLabel(w.weekStart)}
              </span>
            ))}
          </div>
        </section>

        <section className="sheet p-5">
          <h2 className="text-[19px]">Most used perks</h2>
          <p className="text-[13px] text-muted">Redemptions in the last 30 days.</p>
          {o.redemptionsByPerk.length === 0 ? (
            <p className="mt-6 text-[15px] text-muted">No perk has been redeemed yet.</p>
          ) : (
            <ul className="mt-5 space-y-3">
              {o.redemptionsByPerk.map((p) => (
                <li key={`${p.partner}-${p.title}`} title={`${p.title} at ${p.partner}: ${p.n}`}>
                  <div className="flex items-baseline justify-between gap-3 text-[14px]">
                    <span className="truncate">
                      {p.title} <span className="text-muted">· {p.partner}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{p.n}</span>
                  </div>
                  <div className="mt-1.5 border-l border-muted/40">
                    <div className="h-3 rounded-r-[4px] bg-club" style={{ width: `${(p.n / maxPerk) * 100}%`, minWidth: 2 }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
