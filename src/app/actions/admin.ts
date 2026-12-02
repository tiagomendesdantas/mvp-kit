"use server";

import { eq, not } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { partners, perks } from "@/db/schema";
import { renewDemoSubscription } from "@/lib/club/demo-billing";
import { hashPin, isValidPin } from "@/lib/club/pins";
import { requireAdmin } from "@/lib/dal";
import { billingMode } from "@/lib/env";

export type AdminState = { error?: string; ok?: boolean };

const done = (): AdminState => {
  revalidatePath("/admin", "layout");
  revalidatePath("/app", "layout");
  return { ok: true };
};

const partnerInput = z.object({
  name: z.string().trim().min(2, "Give the partner a name.").max(80),
  category: z.string().trim().max(40),
  pin: z.string().refine(isValidPin, "The PIN is 4 to 6 digits."),
});

export async function createPartnerAction(_prev: AdminState, formData: FormData): Promise<AdminState> {
  await requireAdmin();
  const parsed = partnerInput.safeParse({
    name: formData.get("name"),
    category: formData.get("category") ?? "",
    pin: formData.get("pin"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  await db.insert(partners).values({ name: parsed.data.name, category: parsed.data.category, pinHash: await hashPin(parsed.data.pin) });
  return done();
}

export async function setPartnerPinAction(partnerId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  await requireAdmin();
  const pin = String(formData.get("pin") ?? "");
  if (!isValidPin(pin)) return { error: "The PIN is 4 to 6 digits." };
  await db.update(partners).set({ pinHash: await hashPin(pin) }).where(eq(partners.id, partnerId));
  return done();
}

export async function togglePartnerAction(partnerId: string): Promise<void> {
  await requireAdmin();
  await db.update(partners).set({ active: not(partners.active) }).where(eq(partners.id, partnerId));
  done();
}

const perkInput = z.object({
  title: z.string().trim().min(2, "Give the perk a title.").max(80),
  description: z.string().trim().max(200),
  monthlyLimit: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 99), "The monthly limit is a whole number from 1 to 99, or empty for no limit."),
});

export async function createPerkAction(partnerId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  await requireAdmin();
  const parsed = perkInput.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    monthlyLimit: formData.get("monthlyLimit") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  await db.insert(perks).values({ partnerId, ...parsed.data });
  return done();
}

export async function togglePerkAction(perkId: string): Promise<void> {
  await requireAdmin();
  await db.update(perks).set({ active: not(perks.active) }).where(eq(perks.id, perkId));
  done();
}

/** Demo billing only: move a member to the next billing period, as a renewal would. */
export async function renewMemberAction(userId: string): Promise<void> {
  await requireAdmin();
  if (billingMode !== "demo") return;
  await renewDemoSubscription(db, userId);
  done();
}
