import "server-only";
import { and,eq,isNull } from "drizzle-orm";
import { getRequestSession } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { issueEntitlements } from "@/db/schema";
import { activeMembership } from "@/lib/membership";

export async function hasReaderAccess(issueId:string):Promise<boolean> {
  const session=await getRequestSession();
  if(!session) return false;
  const db=getDatabase();
  const [owned,active]=await Promise.all([
    db.select({id:issueEntitlements.id}).from(issueEntitlements).where(and(eq(issueEntitlements.userId,session.user.id),eq(issueEntitlements.issueId,issueId),isNull(issueEntitlements.revokedAt))).limit(1),
    activeMembership(session.user.id),
  ]);
  return Boolean(owned.length||active);
}
