import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDatabase } from "@/lib/database";
import { users } from "@/db/schema";

export async function requireRole(allowed: ("administrator" | "editor")[]) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const [user] = await getDatabase().select().from(users).where(eq(users.email, session.user.email.toLowerCase())).limit(1);
  if (!user || !allowed.includes(user.role as "administrator" | "editor")) notFound();
  return user;
}
