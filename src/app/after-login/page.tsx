import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDatabase } from "@/lib/database";
import { users } from "@/db/schema";
export default async function AfterLogin(){const session=await auth.api.getSession({headers:await headers()});if(!session)redirect("/login");const [staff]=await getDatabase().select({role:users.role}).from(users).where(eq(users.authUserId,session.user.id)).limit(1);redirect(staff && ["administrator","editor"].includes(staff.role)?"/admin":"/account");}
