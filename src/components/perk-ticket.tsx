import Link from "next/link";
import type { PerkForMember } from "@/lib/club/perks";

/** Up to this many uses are drawn as stamps; beyond that a plain count is clearer. */
const MAX_STAMPS = 8;

export function Stamps({ limit, used }: { limit: number; used: number }) {
  if (limit > MAX_STAMPS) {
    return <span className="font-mono text-[12px] tracking-wide text-muted">{used} of {limit} used</span>;
  }
  return (
    <span className="flex items-center gap-1.5" aria-label={`${used} of ${limit} used this month`}>
      {Array.from({ length: limit }, (_, i) => (
        <span
          key={i}
          className={`h-3.5 w-3.5 rounded-full border ${i < used ? "border-stamp bg-stamp" : "border-muted/50 bg-transparent"}`}
        />
      ))}
    </span>
  );
}

export function PerkTicket({ perk, canRedeem, resetLabel }: { perk: PerkForMember; canRedeem: boolean; resetLabel: string }) {
  const usedUp = perk.remaining === 0;
  const body = (
    <div className={`sheet relative flex gap-4 p-4 transition ${usedUp ? "opacity-60" : canRedeem ? "hover:border-club" : ""}`}>
      <div className="flex w-[72px] shrink-0 flex-col items-center justify-center border-r border-dashed border-line pr-4 text-center">
        <span className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">{perk.partnerCategory || "Perk"}</span>
        <span className="mt-1 font-display text-[26px] leading-none text-club">
          {perk.monthlyLimit == null ? "∞" : perk.remaining}
        </span>
        <span className="mt-1 font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
          {perk.monthlyLimit == null ? "any time" : "left"}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="eyebrow">{perk.partnerName}</div>
        <div className="mt-1 font-display text-[20px] leading-snug">{perk.title}</div>
        {perk.description ? <p className="mt-1 text-[14px] leading-snug text-muted">{perk.description}</p> : null}
        <div className="mt-3 flex items-center justify-between gap-3">
          {perk.monthlyLimit == null ? (
            <span className="font-mono text-[12px] tracking-wide text-muted">Every visit</span>
          ) : (
            <Stamps limit={perk.monthlyLimit} used={perk.used} />
          )}
          <span className="text-[13px] text-muted">{usedUp ? `Back ${resetLabel}` : canRedeem ? "Use it →" : ""}</span>
        </div>
      </div>
    </div>
  );
  if (!canRedeem || usedUp) return body;
  return (
    <Link href={`/app/perks/${perk.id}`} className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-club">
      {body}
    </Link>
  );
}
