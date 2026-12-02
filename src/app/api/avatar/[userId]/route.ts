import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { db } from "@/db";
import { avatars } from "@/db/schema";
import { getCurrentUser } from "@/lib/dal";

/** A member's photo. Only the member and admins may fetch it. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/avatar/[userId]">) {
  const { userId } = await ctx.params;
  const me = await getCurrentUser();
  if (!me) return new Response("Not signed in", { status: 401 });
  if (me.id !== userId && me.role !== "admin") return new Response("Not allowed", { status: 403 });
  const [photo] = await db.select().from(avatars).where(eq(avatars.userId, userId));
  if (!photo) return new Response("No photo", { status: 404 });
  return new Response(Buffer.from(photo.dataBase64, "base64"), {
    headers: {
      "Content-Type": photo.mime,
      // Private: a shared cache must never hand one member's photo to another request.
      "Cache-Control": "private, max-age=3600",
    },
  });
}
