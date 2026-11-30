import "server-only";
import { and,desc,eq } from "drizzle-orm";
import { issues,magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
export function publishedIssues(){return getDatabase().select({id:issues.id,title:issues.title,magazineTitle:magazines.title,issueNumber:issues.issueNumber,pageCount:issues.pageCount,isPremium:issues.isPremium}).from(issues).innerJoin(magazines,eq(issues.magazineId,magazines.id)).where(and(eq(issues.status,"published"),eq(magazines.status,"published"))).orderBy(desc(issues.publishedAt));}
export async function publishedIssue(id:string){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return undefined;const [item]=await getDatabase().select({id:issues.id,title:issues.title,magazineTitle:magazines.title,previewPageCount:issues.previewPageCount,pageCount:issues.pageCount,isPremium:issues.isPremium}).from(issues).innerJoin(magazines,eq(issues.magazineId,magazines.id)).where(and(eq(issues.id,id),eq(issues.status,"published"),eq(magazines.status,"published"))).limit(1);return item;}
