"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { db } from "@/db";
import { users } from "@/db/schema";

export type FormState = { error?: string };

const signUpInput = z.object({
  name: z.string().trim().min(2, "Tell us your name.").max(80),
  email: z.email("That email address does not look right.").max(200),
  password: z.string().min(8, "Use at least 8 characters for the password.").max(200),
});

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpInput.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const email = parsed.data.email.toLowerCase();

  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (existing) return { error: "There is already an account with that email. Log in instead." };

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  try {
    await db.insert(users).values({ name: parsed.data.name, email, passwordHash });
  } catch {
    // Two sign-ups with the same email at the same moment: the unique index decides.
    return { error: "There is already an account with that email. Log in instead." };
  }
  // On success signIn redirects by throwing, so nothing after it runs.
  await signIn("credentials", { email, password: parsed.data.password, redirectTo: "/join" });
  return {};
}

export async function logInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  try {
    await signIn("credentials", { email, password, redirectTo: "/app" });
  } catch (e) {
    if (e instanceof AuthError) return { error: "That email and password do not match." };
    throw e; // the redirect after a successful login
  }
  return {};
}

export async function logOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
