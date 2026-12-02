import type { Metadata } from "next";
import Link from "next/link";
import { LogInForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <>
      <p className="eyebrow">Welcome back</p>
      <h1 className="mt-3 mb-7 text-[38px] leading-tight">Log in to your card</h1>
      <LogInForm />
      <p className="mt-6 text-[15px] text-muted">
        Not a member yet?{" "}
        <Link href="/signup" className="font-semibold text-ink underline underline-offset-4">
          Join the club
        </Link>
      </p>
    </>
  );
}
