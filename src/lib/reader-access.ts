import "server-only";
import { and,eq,gt,isNull,lte,or } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getDatabase } from "@/lib/database";
import { issueEntitlements,subscriptions } from "@/db/schema";

export async function hasReaderAccess(issueId:string):Promise<boolean> {
  const session=await auth.api.getSession({headers:await headers()});
  if(!session) return false;
  const db=getDatabase(), now=new Date();
  const [owned,active]=await Promise.all([
    db.select({id:issueEntitlements.id}).from(issueEntitlements).where(and(eq(issueEntitlements.userId,session.user.id),eq(issueEntitlements.issueId,issueId),isNull(issueEntitlements.revokedAt))).limit(1),
    db.select({id:subscriptions.id}).from(subscriptions).where(and(eq(subscriptions.userId,session.user.id),lte(subscriptions.startsAt,now),gt(subscriptions.endsAt,now),or(isNull(subscriptions.revokedAt),gt(subscriptions.revokedAt,now)))).limit(1),
  ]);
  return Boolean(owned.length||active.length);
}
