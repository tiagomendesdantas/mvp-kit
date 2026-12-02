import Link from "next/link";

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/members", label: "Members" },
  { href: "/admin/perks", label: "Partners & perks" },
  { href: "/admin/redemptions", label: "Redemptions" },
];

// Static frame only. Each admin page checks the admin role itself (see lib/dal.ts).
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-5 pb-16 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-line py-5">
        <Link href="/admin" className="font-display text-xl tracking-tight">
          Corner Club <span className="font-mono text-[11px] tracking-[0.18em] text-stamp uppercase">admin</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-[14px] font-semibold">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-full px-3.5 py-2 hover:bg-surface">
              {n.label}
            </Link>
          ))}
          <Link href="/app" className="rounded-full px-3.5 py-2 text-muted hover:bg-surface">
            Member view
          </Link>
        </nav>
      </header>
      <div className="pt-8">{children}</div>
    </div>
  );
}
