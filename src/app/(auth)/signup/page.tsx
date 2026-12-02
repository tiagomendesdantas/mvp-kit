import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Join" };

export default function SignUpPage() {
  return (
    <>
      <p className="eyebrow">Step 1 of 2</p>
      <h1 className="mt-3 mb-7 text-[38px] leading-tight">Create your account</h1>
      <SignUpForm />
      <p className="mt-6 text-[15px] text-muted">
        Already have a card?{" "}
        <Link href="/login" className="font-semibold text-ink underline underline-offset-4">
          Log in
        </Link>
      </p>
    </>
  );
}
