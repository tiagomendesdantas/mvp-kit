import "server-only";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { auth } from "@/auth";
import { db } from "@/db";
import { avatars, users } from "@/db/schema";

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: "member" | "admin";
  memberNo: number | null;
  createdAt: Date;
  /** Address of the profile photo, or null when none was uploaded. */
  photoUrl: string | null;
};

/**
 * The signed-in user, read from the database once per request. Every page, action and route
 * handler that needs a user goes through here; nothing trusts the session cookie's contents
 * beyond the user id.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Who is signed in is only knowable at request time. Saying so first keeps Next.js from
  // trying to prerender through the session check (Auth.js draws random values while it runs,
  // which a prerender refuses).
  await connection();
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      memberNo: users.memberNo,
      createdAt: users.createdAt,
      photoAt: avatars.updatedAt,
    })
    .from(users)
    .leftJoin(avatars, eq(avatars.userId, users.id))
    .where(eq(users.id, id));
  if (!row) return null;
  const { photoAt, ...user } = row;
  return { ...user, photoUrl: photoAt ? `/api/avatar/${user.id}?v=${photoAt.getTime()}` : null };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/app");
  return user;
}
