"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { redeemAction, type RedeemState } from "@/app/actions/member";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];
const MAX_PIN = 6;

type Props = {
  perkId: string;
  perkTitle: string;
  partnerName: string;
  /**
   * Why the perk cannot be redeemed right now, or null when it can. The page re-renders the
   * moment a redemption is recorded, and by then the perk may be used up; this component stays
   * mounted through that, so the confirmation stamp is not replaced by the "used up" notice.
   */
  blocked: string | null;
};

export function RedeemPanel({ perkId, perkTitle, partnerName, blocked }: Props) {
  const [state, action, pending] = useActionState<RedeemState, FormData>(redeemAction.bind(null, perkId), { status: "idle" });
  const [started, setStarted] = useState(false);
  const [pin, setPin] = useState("");

  // The pad empties as the PIN is sent, so a wrong PIN leaves it ready for the next try.
  // (The form data is collected before this runs, so the PIN typed is the PIN checked.)
  const submit = (formData: FormData) => {
    setPin("");
    action(formData);
  };

  if (state.status === "ok") {
    const at = new Date(state.at);
    return (
      <div className="flex flex-col items-center py-6 text-center" role="status">
        <div
          className="grid h-52 w-52 place-items-center rounded-full border-[5px] border-double border-stamp text-stamp"
          style={{ animation: "stamp-in 420ms cubic-bezier(.2,.9,.3,1.2) both" }}
        >
          <div>
            <div className="font-mono text-[11px] tracking-[0.3em] uppercase">Corner Club</div>
            <div className="font-display text-[34px] leading-none tracking-tight">Redeemed</div>
            <div className="mt-1.5 font-mono text-[13px] tracking-[0.12em] tabular-nums">
              {at.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} · {at.toLocaleTimeString("en-GB")}
            </div>
          </div>
        </div>
        <h2 className="mt-7 text-[26px] leading-tight">{perkTitle}</h2>
        <p className="mt-1 text-muted">{partnerName}</p>
        <p className="mt-4 text-[15px]">
          {state.remaining == null ? "No limit on this one." : state.remaining === 0 ? "That was the last one this month." : `${state.remaining} left this month.`}
        </p>
        <Link href="/app" className="btn-primary mt-7">
          Back to my card
        </Link>
      </div>
    );
  }

  if (blocked) return <p className="notice">{blocked}</p>;

  if (!started) {
    return (
      <div className="sheet p-6 text-center">
        <p className="eyebrow">At the counter</p>
        <h2 className="mt-3 text-[26px] leading-tight">Hand your phone to the staff at {partnerName}</h2>
        <p className="mx-auto mt-2 max-w-xs text-[15px] text-muted">They type their PIN to confirm. It is counted the moment they do.</p>
        <button type="button" className="btn-primary mt-6 w-full" onClick={() => setStarted(true)}>
          I am at the counter
        </button>
      </div>
    );
  }

  return (
    <form action={submit} className="sheet p-6">
      <p className="eyebrow text-center">Staff only</p>
      <h2 className="mt-2 text-center text-[24px]">Enter the {partnerName} PIN</h2>
      <input type="hidden" name="pin" value={pin} />
      <div className="my-5 flex justify-center gap-3" aria-label={`${pin.length} digits entered`}>
        {Array.from({ length: MAX_PIN }, (_, i) => (
          <span key={i} className={`h-3.5 w-3.5 rounded-full border ${i < pin.length ? "border-club bg-club" : "border-line"}`} />
        ))}
      </div>
      {state.status === "error" ? (
        <p role="alert" className="notice mb-4 text-center">
          {state.message}
        </p>
      ) : null}
      <div className="mx-auto grid max-w-[280px] grid-cols-3 gap-2.5">
        {KEYS.map((k, i) =>
          k === "" ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              aria-label={k === "⌫" ? "Delete last digit" : `Digit ${k}`}
              className="h-14 rounded-2xl border border-line bg-paper font-mono text-[22px] transition active:scale-95 active:bg-club-soft"
              onClick={() => setPin((p) => (k === "⌫" ? p.slice(0, -1) : p.length < MAX_PIN ? p + k : p))}
            >
              {k}
            </button>
          ),
        )}
      </div>
      <button type="submit" className="btn-primary mt-6 w-full" disabled={pin.length < 4 || pending}>
        {pending ? "Checking…" : "Confirm redemption"}
      </button>
    </form>
  );
}
