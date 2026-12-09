import { and, eq } from "drizzle-orm";
import { issuePdfs, issues, magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { renderPdfPage } from "@/lib/pdf-server";
import { canReadPage, validPageNumber } from "@/lib/reader-rules";
import { hasReaderAccess } from "@/lib/reader-access";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(_request:Request,{params}:{params:Promise<{id:string;page:string}>}) {
  const {id,page}=await params;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return new Response(null,{status:404});
  try {
    const db=getDatabase();
    const [issue]=await db.select({status:issues.status,magazineStatus:magazines.status,isPremium:issues.isPremium,previewPageCount:issues.previewPageCount,pageCount:issues.pageCount}).from(issues).innerJoin(magazines,eq(issues.magazineId,magazines.id)).where(and(eq(issues.id,id))).limit(1);
    if(!issue || !validPageNumber(page,issue.pageCount)) return new Response(null,{status:404});
    if(!canReadPage(issue,Number(page)) && !(issue.status==="published" && issue.magazineStatus==="published" && await hasReaderAccess(id) && canReadPage(issue,Number(page),true))) return new Response(null,{status:403,headers:{"Cache-Control":"no-store"}});
    const [pdf]=await db.select({data:issuePdfs.data}).from(issuePdfs).where(eq(issuePdfs.issueId,id)).limit(1);
    if(!pdf) return new Response(null,{status:404});
    const image=await renderPdfPage(pdf.data,Number(page));
    return new Response(new Uint8Array(image),{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Disposition":"inline"}});
  } catch (error) {console.error("PDF page rendering failed:",error instanceof Error ? `${error.name}: ${error.message}` : "unknown error");return new Response(null,{status:503,headers:{"Cache-Control":"no-store"}});}
}
