import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { db } from "@/server/db";

/** Check the session on the server and reuse it within this request. */
export const requireUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  return session.user;
});

/** Public pages can display a sign-in link when there is no session. */
export const getOptionalUser = cache(async () => {
  const session = await auth();
  return session?.user ?? null;
});

/** Load preferences by user ID, including for the demo account. */
export const requireUserRecord = cache(async () => {
  const sessionUser = await requireUser();
  const user = await db
    .selectFrom("users")
    .selectAll()
    .where("id", "=", sessionUser.id)
    .executeTakeFirst();

  if (!user) {
    redirect("/login");
  }

  return user;
});
