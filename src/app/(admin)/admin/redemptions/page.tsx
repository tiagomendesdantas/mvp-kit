import type { Metadata } from "next";
import { db } from "@/db";
import { recentRedemptions } from "@/lib/club/admin";
import { requireAdmin } from "@/lib/dal";

export const metadata: Metadata = { title: "Redemptions" };

export default async function RedemptionsPage() {
  await requireAdmin();
  const rows = await recentRedemptions(db, 100);
  return (
    <main className="space-y-5">
      <h1 className="text-[34px] leading-tight">Redemptions</h1>
      <p className="text-[14px] text-muted">The latest 100, newest first. Times are UTC.</p>
      <div className="sheet overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[14px]">
          <thead className="border-b border-line text-[12px] tracking-wide text-muted uppercase">
            <tr>
              <th className="px-4 py-3 font-semibold">When</th>
              <th className="px-4 py-3 font-semibold">Member</th>
              <th className="px-4 py-3 font-semibold">Perk</th>
              <th className="px-4 py-3 font-semibold">Partner</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted">
                  No perk has been redeemed yet.
                </td>
              </tr>
            ) : null}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-mono text-[13px] tabular-nums">
                  {r.at.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}
                </td>
                <td className="px-4 py-3">
                  {r.member} <span className="font-mono text-[12px] text-muted">#{r.memberNo}</span>
                </td>
                <td className="px-4 py-3">{r.perk}</td>
                <td className="px-4 py-3 text-muted">{r.partner}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
