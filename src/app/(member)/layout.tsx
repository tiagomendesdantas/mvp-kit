import Link from "next/link";
import { env } from "@/lib/env";

// Static frame only. Who is signed in is decided inside each page (see lib/dal.ts).
export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-xl px-5 pb-16">
      <header className="flex items-center justify-between py-5">
        <Link href="/app" className="font-display text-xl tracking-tight">
          Corner Club
        </Link>
        <nav className="flex items-center gap-1 text-[15px] font-semibold">
          <Link href="/app" className="rounded-full px-3.5 py-2 hover:bg-surface">
            Card
          </Link>
          <Link href="/app/account" className="rounded-full px-3.5 py-2 hover:bg-surface">
            Account
          </Link>
        </nav>
      </header>
      {env.DEMO_NOTICE ? (
        <p className="mb-5 rounded-xl border border-dashed border-muted/50 px-4 py-3 text-[13px] leading-relaxed text-muted" role="note">
          <span className="font-mono text-[11px] tracking-[0.16em] text-stamp uppercase">Demo</span> {env.DEMO_NOTICE}
        </p>
      ) : null}
      {children}
    </div>
  );
}
