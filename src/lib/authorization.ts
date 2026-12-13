import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { getDatabase } from "@/lib/database";
import { users } from "@/db/schema";
import { productCheckoutAccess, productCheckoutConfigured } from "@/lib/cashfree";

export const getRequestSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export async function getProductCheckoutAccess(kind: "issue" | "plan") {
  return productCheckoutConfigured(kind)
    ? productCheckoutAccess(kind, (await getRequestSession())?.user)
    : "closed";
}

export async function requireReader() {
  const session = await getRequestSession();
  if (!session) redirect("/login?next=account");
  return session.user;
}

export async function requireRole(allowed: ("administrator" | "editor")[]) {
  const session = await getRequestSession();
  if (!session) redirect("/login");
  const [user] = await getDatabase().select().from(users).where(eq(users.authUserId, session.user.id)).limit(1);
  if (!user || !allowed.includes(user.role as "administrator" | "editor")) notFound();
  return user;
}
