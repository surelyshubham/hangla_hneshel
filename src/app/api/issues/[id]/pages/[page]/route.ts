import { and, eq, sql } from "drizzle-orm";
import { issuePdfs, issues, magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { cachedPdfPage } from "@/lib/pdf-server";
import { canReadPage, validPageNumber } from "@/lib/reader-rules";
import { hasReaderAccess } from "@/lib/reader-access";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{id:string;page:string}>}) {
  const {id,page}=await params;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response(null,{status:404});
  try {
    const db=getDatabase();
    const [issue]=await db.select({status:issues.status,magazineStatus:magazines.status,isPremium:issues.isPremium,previewPageCount:issues.previewPageCount,pageCount:issues.pageCount,version:sql<string>`${issuePdfs}.xmin::text`}).from(issues).innerJoin(magazines,eq(issues.magazineId,magazines.id)).innerJoin(issuePdfs,eq(issuePdfs.issueId,issues.id)).where(eq(issues.id,id)).limit(1);
    if(!issue || !validPageNumber(page,issue.pageCount)) return new Response(null,{status:404});
    if(!canReadPage(issue,Number(page)) && !(issue.status==="published" && issue.magazineStatus==="published" && await hasReaderAccess(id) && canReadPage(issue,Number(page),true))) return new Response(null,{status:403,headers:{"Cache-Control":"no-store"}});
    const image=await cachedPdfPage(`${id}:${issue.version}:${page}`, Number(page), async () => {
      const [pdf] = await db.select({ data: issuePdfs.data }).from(issuePdfs)
        .where(and(eq(issuePdfs.issueId, id), sql`${issuePdfs}.xmin::text = ${issue.version}`)).limit(1);
      if (!pdf) throw new Error("Issue PDF changed during rendering");
      return pdf.data;
    });
    return new Response(new Uint8Array(image),{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Disposition":"inline"}});
  } catch (error) {console.error("PDF page rendering failed:",error instanceof Error ? `${error.name}: ${error.message}` : "unknown error");return new Response(null,{status:503,headers:{"Cache-Control":"no-store"}});}
}
