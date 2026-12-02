import type { Metadata } from "next";
import { renewMemberAction } from "@/app/actions/admin";
import { db } from "@/db";
import { listMembers } from "@/lib/club/admin";
import { requireAdmin } from "@/lib/dal";
import { billingMode } from "@/lib/env";

export const metadata: Metadata = { title: "Members" };

const date = (d: Date | null) => (d ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : "—");

export default async function MembersPage() {
  await requireAdmin();
  const members = await listMembers(db, new Date());

  return (
    <main className="space-y-5">
      <h1 className="text-[34px] leading-tight">Members</h1>
      {billingMode === "demo" ? (
        <p className="text-[14px] text-muted">
          Demo billing is on. <strong className="font-semibold text-ink">Renew now</strong> moves a member to their next
          month, which is what a paid renewal does: perk counts start again and the history stays.
        </p>
      ) : null}
      <div className="sheet overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-[14px]">
          <thead className="border-b border-line text-[12px] tracking-wide text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-semibold">No.</th>
              <th className="px-4 py-3 font-semibold">Member</th>
              <th className="px-4 py-3 font-semibold">Joined</th>
              <th className="px-4 py-3 font-semibold">Membership</th>
              <th className="px-4 py-3 font-semibold">Month ends</th>
              <th className="px-4 py-3 text-right font-semibold">Used this month</th>
              {billingMode === "demo" ? <th className="px-4 py-3" /> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {members.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted">
                  Nobody has signed up yet.
                </td>
              </tr>
            ) : null}
            {members.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-mono tabular-nums">{m.memberNo}</td>
                <td className="px-4 py-3">
                  <div className="font-semibold">{m.name || "—"}</div>
                  <div className="text-muted">{m.email}</div>
                </td>
                <td className="px-4 py-3 tabular-nums">{date(m.joinedAt)}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden className={`h-2 w-2 rounded-full ${m.active ? "bg-club" : "bg-muted/50"}`} />
                    {m.active ? (m.cancelAtPeriodEnd ? "Active, will not renew" : "Active") : m.status ? `Not active (${m.status})` : "Never joined"}
                  </span>
                </td>
                <td className="px-4 py-3 tabular-nums">{date(m.periodEnd)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{m.redemptionsThisPeriod}</td>
                {billingMode === "demo" ? (
                  <td className="px-4 py-3 text-right">
                    {m.provider === "demo" && m.active ? (
                      <form action={renewMemberAction.bind(null, m.id)}>
                        <button className="rounded-full border border-line px-3 py-1.5 text-[13px] font-semibold hover:border-ink" aria-label={`Renew ${m.name} now`}>
                          Renew now
                        </button>
                      </form>
                    ) : null}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
