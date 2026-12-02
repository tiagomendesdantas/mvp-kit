"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import sharp from "sharp";
import { z } from "zod";
import { db } from "@/db";
import { avatars, users } from "@/db/schema";
import { checkoutUrl, portalUrl } from "@/lib/billing";
import { cancelDemoSubscription, startDemoSubscription } from "@/lib/club/demo-billing";
import { MAX_FAILED_PINS, PIN_LOCK_MINUTES, redeemPerk } from "@/lib/club/perks";
import { requireUser } from "@/lib/dal";
import { billingMode } from "@/lib/env";

export type SimpleState = { error?: string; ok?: boolean };

export async function updateNameAction(_prev: SimpleState, formData: FormData): Promise<SimpleState> {
  const user = await requireUser();
  const parsed = z.string().trim().min(2).max(80).safeParse(formData.get("name"));
  if (!parsed.success) return { error: "Your name needs 2 to 80 characters." };
  await db.update(users).set({ name: parsed.data }).where(eq(users.id, user.id));
  revalidatePath("/app", "layout");
  return { ok: true };
}

const MAX_UPLOAD_BYTES = 1_800_000;

/** Store the profile photo. Whatever arrives is decoded and re-encoded here as a 512 px JPEG. */
export async function uploadAvatarAction(formData: FormData): Promise<SimpleState> {
  const user = await requireUser();
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a photo first." };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "That photo is too large. Try a smaller one." };
  let jpeg: Buffer;
  try {
    jpeg = await sharp(Buffer.from(await file.arrayBuffer()))
      .rotate() // honour the camera's orientation, then drop the metadata
      .resize(512, 512, { fit: "cover", position: "attention" })
      .jpeg({ quality: 82 })
      .toBuffer();
  } catch {
    return { error: "That file is not an image we can read." };
  }
  const values = { userId: user.id, mime: "image/jpeg", dataBase64: jpeg.toString("base64"), updatedAt: new Date() };
  await db.insert(avatars).values(values).onConflictDoUpdate({ target: avatars.userId, set: values });
  revalidatePath("/app", "layout");
  return { ok: true };
}

export async function subscribeAction(): Promise<void> {
  const user = await requireUser();
  redirect(await checkoutUrl(user));
}

export async function manageBillingAction(): Promise<void> {
  const user = await requireUser();
  redirect(await portalUrl(user));
}

/** Demo billing only. Refuses to run when Stripe is configured. */
export async function demoSubscribeAction(): Promise<void> {
  const user = await requireUser();
  if (billingMode !== "demo") redirect("/join");
  await startDemoSubscription(db, user.id, new Date());
  revalidatePath("/app", "layout");
  redirect("/app?joined=1");
}

export async function demoCancelAction(): Promise<void> {
  const user = await requireUser();
  if (billingMode !== "demo") redirect("/app/account");
  await cancelDemoSubscription(db, user.id);
  revalidatePath("/app", "layout");
  redirect("/app/account");
}

export type RedeemState =
  | { status: "idle" }
  | { status: "ok"; at: string; remaining: number | null }
  | { status: "error"; message: string };

const REDEEM_MESSAGES = {
  not_member: "This membership is not active, so the perk cannot be used.",
  perk_unavailable: "This perk is not available any more.",
  limit_reached: "This perk has been used up for this month.",
  locked: `Too many wrong PINs. Try again in ${PIN_LOCK_MINUTES} minutes.`,
} as const;

export async function redeemAction(perkId: string, _prev: RedeemState, formData: FormData): Promise<RedeemState> {
  const user = await requireUser();
  const pin = String(formData.get("pin") ?? "");
  const now = new Date();
  const result = await redeemPerk(db, { userId: user.id, perkId, pin, now });
  if (result.ok) {
    revalidatePath("/app", "layout");
    return { status: "ok", at: now.toISOString(), remaining: result.remaining };
  }
  if (result.reason === "wrong_pin") {
    const left = result.attemptsLeft;
    return {
      status: "error",
      message: left > 0 ? `That PIN is not right. ${left} of ${MAX_FAILED_PINS} tries left.` : REDEEM_MESSAGES.locked,
    };
  }
  return { status: "error", message: REDEEM_MESSAGES[result.reason] };
}
