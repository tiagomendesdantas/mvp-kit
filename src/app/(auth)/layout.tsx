import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-8">
      <Link href="/" className="font-display text-xl tracking-tight">
        Corner Club
      </Link>
      <div className="flex flex-1 flex-col justify-center py-10">{children}</div>
    </main>
  );
}
