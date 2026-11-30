import { and,eq } from "drizzle-orm";
import { issueCovers,issues,magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){const {id}=await params;if(!/^[0-9a-f-]{36}$/i.test(id))return new Response(null,{status:404});const [cover]=await getDatabase().select({data:issueCovers.imageData}).from(issueCovers).innerJoin(issues,eq(issueCovers.issueId,issues.id)).innerJoin(magazines,eq(issues.magazineId,magazines.id)).where(and(eq(issueCovers.issueId,id),eq(issues.status,"published"),eq(magazines.status,"published"))).limit(1);if(!cover)return new Response(null,{status:404});return new Response(new Uint8Array(cover.data),{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});}
