import Link from "next/link";
import { MemberCard } from "@/components/member-card";
import { env } from "@/lib/env";

const HOW = [
  { n: "01", title: "Join for the month", body: "One fee. Cancel whenever you like and keep your card until the month runs out." },
  { n: "02", title: "Carry the card", body: "Your photo and member number, live on your phone. Nothing to print or lose." },
  { n: "03", title: "Use your perks", body: "Show the card at the counter. Staff confirm on your phone and it is counted for you." },
];

const PLACES = [
  { name: "Tide & Bean", kind: "Coffee", perk: "Four flat whites a month" },
  { name: "Stillwater Yoga", kind: "Classes", perk: "A drop-in class every month" },
  { name: "Flour & Salt Bakery", kind: "Food", perk: "Loaf of the week, half price" },
  { name: "North Lane Books", kind: "Shops", perk: "10% off, every visit" },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-5 pb-20 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <span className="font-display text-xl tracking-tight">Corner Club</span>
        <nav className="flex items-center gap-2">
          <Link href="/login" className="rounded-full px-4 py-2 text-[15px] font-semibold hover:bg-surface">
            Log in
          </Link>
          <Link href="/signup" className="btn-primary !px-4 !py-2">
            Join
          </Link>
        </nav>
      </header>

      <section className="grid items-center gap-10 pt-6 pb-14 md:grid-cols-[1.05fr_0.95fr] md:pt-12">
        <div>
          <p className="eyebrow">A members&rsquo; club for the neighbourhood</p>
          <h1 className="mt-4 text-[44px] leading-[1.02] sm:text-[60px]">
            The good places on your corner, <em className="text-club">on one card.</em>
          </h1>
          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted">
            Pay once a month. Get free coffees, classes and discounts at the independent businesses around you. Each
            perk is counted for you and starts fresh when your month renews.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link href="/signup" className="btn-primary">
              Become a member · {env.PLAN_PRICE_LABEL}/month
            </Link>
            <Link href="/login" className="text-[15px] font-semibold underline decoration-line underline-offset-4 hover:decoration-ink">
              I already have a card
            </Link>
          </div>
        </div>
        <div className="flex justify-center md:justify-end">
          <div className="w-full max-w-[420px] rotate-[-2.5deg]">
            <MemberCard name="Ines Carvalho" memberNo={1001} photoUrl={null} validThrough="2027-01-01T00:00:00Z" active />
          </div>
        </div>
      </section>

      <section className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-3">
        {HOW.map((s) => (
          <div key={s.n} className="bg-surface p-6">
            <div className="font-mono text-[12px] tracking-[0.18em] text-stamp">{s.n}</div>
            <h2 className="mt-3 text-[22px]">{s.title}</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{s.body}</p>
          </div>
        ))}
      </section>

      <section className="pt-16">
        <p className="eyebrow">Where it works</p>
        <h2 className="mt-3 text-[32px] sm:text-[38px]">Four places to start with</h2>
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {PLACES.map((p) => (
            <li key={p.name} className="grid grid-cols-[1fr_auto] items-baseline gap-4 py-4 sm:grid-cols-[1.2fr_0.6fr_1fr]">
              <span className="font-display text-[21px]">{p.name}</span>
              <span className="hidden font-mono text-[11px] tracking-[0.16em] text-muted uppercase sm:block">{p.kind}</span>
              <span className="text-right text-[15px] text-muted sm:text-left">{p.perk}</span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-20 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-[13px] text-muted">
        <span>Corner Club is a demonstration built on the MVP Kit. The businesses are invented.</span>
        <Link href="/login" className="underline underline-offset-4">
          Member login
        </Link>
      </footer>
    </main>
  );
}
