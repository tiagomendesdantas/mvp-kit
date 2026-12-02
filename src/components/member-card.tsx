"use client";

import { useSyncExternalStore } from "react";

export type MemberCardProps = {
  name: string;
  memberNo: number | null;
  photoUrl: string | null;
  /** ISO date the current paid period ends, or null when there is no active membership. */
  validThrough: string | null;
  active: boolean;
};

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "CC";

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

// A clock that ticks once a second. On the server (and for the first paint) it reads 0,
// which the card shows as a placeholder, so server and browser markup agree.
const subscribeToSeconds = (onTick: () => void) => {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
};
const currentSecond = () => Math.floor(Date.now() / 1000);
const noSecondYet = () => 0;

/** The digital membership card. The clock and the sheen keep moving, so a screenshot is visibly stale. */
export function MemberCard({ name, memberNo, photoUrl, validThrough, active }: MemberCardProps) {
  const second = useSyncExternalStore(subscribeToSeconds, currentSecond, noSecondYet);
  const now = second ? new Date(second * 1000) : null;

  return (
    <div
      className="relative aspect-[1.586/1] w-full max-w-[420px] overflow-hidden rounded-[22px] bg-club text-paper shadow-[0_18px_40px_-18px_rgba(20,53,41,0.65)]"
      aria-label={`Membership card for ${name || "member"}`}
    >
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 22%, #f3ede2 0 1px, transparent 1.5px), radial-gradient(circle at 70% 64%, #f3ede2 0 1px, transparent 1.5px)",
          backgroundSize: "22px 22px, 31px 31px",
        }}
      />
      <div aria-hidden className="absolute -right-16 -bottom-24 h-64 w-64 rounded-full border border-gold/50" />
      <div aria-hidden className="absolute -right-6 -bottom-14 h-44 w-44 rounded-full border border-gold/30" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/14 to-transparent"
        style={{ animation: "card-sheen 6s ease-in-out infinite" }}
      />

      <div className="relative flex h-full flex-col justify-between p-5 sm:p-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="font-display text-[22px] leading-none tracking-tight">Corner Club</div>
            <div className="mt-1.5 font-mono text-[10px] tracking-[0.22em] text-paper/70 uppercase">Member</div>
          </div>
          <div
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase ${
              active ? "bg-paper/12 text-paper" : "bg-stamp text-paper"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[#7fe0a8]" : "bg-paper"}`} />
            {active ? "Active" : "Not active"}
          </div>
        </div>

        <div className="flex items-end gap-4">
          <div className="h-[84px] w-[84px] shrink-0 overflow-hidden rounded-2xl border-2 border-paper/85 bg-club-deep sm:h-[96px] sm:w-[96px]">
            {photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- served by an authenticated route, not optimisable
              <img src={photoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full w-full place-items-center font-display text-3xl text-paper/80">{initials(name)}</div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-[24px] leading-tight sm:text-[27px]">{name || "Your name"}</div>
            <div className="mt-2 grid grid-cols-2 gap-x-3 font-mono text-[10px] tracking-[0.12em] text-paper/70 uppercase">
              <div>
                No.
                <div className="mt-0.5 text-[13px] tracking-[0.08em] text-paper">{memberNo ?? "—"}</div>
              </div>
              <div>
                Valid through
                <div className="mt-0.5 text-[13px] tracking-[0.04em] text-paper">{validThrough ? shortDate(validThrough) : "—"}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-gold/40 pt-2.5 font-mono text-[11px] tracking-[0.1em] text-paper/75">
          <span suppressHydrationWarning>
            {now ? now.toLocaleDateString("en-GB", { weekday: "short", day: "2-digit", month: "short" }) : " "}
          </span>
          <span className="tabular-nums text-paper" suppressHydrationWarning aria-live="off">
            {now ? now.toLocaleTimeString("en-GB") : "--:--:--"}
          </span>
        </div>
      </div>
    </div>
  );
}
