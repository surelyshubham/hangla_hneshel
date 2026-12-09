"use server";
import { randomUUID } from "node:crypto";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { issueCovers, issuePdfs, issues, magazines, pdfUploadChunks, pdfUploads } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { countPdfPages } from "@/lib/pdf-server";
import { MAX_PDF_BYTES, PDF_CHUNK_BYTES, validPdfHeader } from "@/lib/reader-rules";
import { prepareAdminImage } from "@/lib/admin-image";
import { parseRupees } from "@/lib/price-rules";

const validId=(id:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
export async function saveIssueCover(_state:{message:string},form:FormData):Promise<{message:string}>{
  await requireRole(["administrator"]);const id=String(form.get("id")??"");if(!validId(id))return {message:"সংখ্যাটি পাওয়া যায়নি।"};
  try{const data=await prepareAdminImage(form.get("image"));await getDatabase().insert(issueCovers).values({issueId:id,imageData:data}).onConflictDoUpdate({target:issueCovers.issueId,set:{imageData:data}});revalidatePath("/");revalidatePath("/magazines");revalidatePath("/admin/issues");return {message:"প্রচ্ছদের ছবি সংরক্ষিত হয়েছে।"};}catch{return {message:"ছবি সংরক্ষণ করা যায়নি। JPEG, PNG বা WebP (সর্বোচ্চ ৭০০ KB) দিন।"};}
}
export async function removeIssueCover(_state:{message:string},form:FormData):Promise<{message:string}>{await requireRole(["administrator"]);const id=String(form.get("id")??"");if(!validId(id))return {message:"সংখ্যাটি পাওয়া যায়নি।"};try{await getDatabase().delete(issueCovers).where(eq(issueCovers.issueId,id));revalidatePath("/");revalidatePath("/magazines");revalidatePath("/admin/issues");return {message:"প্রচ্ছদের ছবি সরানো হয়েছে।"};}catch{return {message:"ছবি সরানো যায়নি।"};}}
type Result={error?:string; uploadId?:string; issueId?:string};
export async function startPdfUpload(size:number):Promise<Result> {
  const user=await requireRole(["administrator"]);
  if(!Number.isSafeInteger(size)||size<5||size>MAX_PDF_BYTES) return {error:"PDF সর্বোচ্চ ২০ MB হতে হবে।"};
  try {
    const db=getDatabase();
    await db.delete(pdfUploads).where(lt(pdfUploads.createdAt,new Date(Date.now()-24*60*60*1000)));
    const [upload]=await db.insert(pdfUploads).values({userId:user.id,size}).returning({id:pdfUploads.id});
    return {uploadId:upload.id};
  } catch {return {error:"আপলোড শুরু করা যায়নি। আবার চেষ্টা করুন।"};}
}
export async function uploadPdfChunk(form:FormData):Promise<Result> {
  const user=await requireRole(["administrator"]), uploadId=String(form.get("uploadId")??""), part=Number(form.get("part")), file=form.get("chunk");
  if(!validId(uploadId)||!Number.isInteger(part)||part<0||!(file instanceof File)) return {error:"আপলোডের অংশটি সঠিক নয়।"};
  try {
    const db=getDatabase(), [upload]=await db.select().from(pdfUploads).where(and(eq(pdfUploads.id,uploadId),eq(pdfUploads.userId,user.id))).limit(1);
    if(!upload||part>=Math.ceil(upload.size/PDF_CHUNK_BYTES)||file.size!==Math.min(PDF_CHUNK_BYTES,upload.size-part*PDF_CHUNK_BYTES)) return {error:"আপলোডের অংশটি সঠিক নয়।"};
    const data=Buffer.from(await file.arrayBuffer());
    await db.insert(pdfUploadChunks).values({uploadId,part,data}).onConflictDoUpdate({target:[pdfUploadChunks.uploadId,pdfUploadChunks.part],set:{data}});
    return {};
  } catch {return {error:"PDF আপলোড করা যায়নি।"};}
}
export async function finishPdfUpload(form:FormData):Promise<Result> {
  const user=await requireRole(["administrator"]), uploadId=String(form.get("uploadId")??""), magazineId=String(form.get("magazineId")??""), title=String(form.get("title")??"").trim(), issueNumber=Number(form.get("issueNumber")), preview=Number(form.get("preview")), premium=form.get("premium")==="true", status=form.get("status")==="published"?"published":"draft", priceInPaisa=parseRupees(String(form.get("price")??""));
  if(!validId(uploadId)||!validId(magazineId)||!title||title.length>200||!Number.isInteger(issueNumber)||issueNumber<1||issueNumber>99999||!Number.isInteger(preview)||preview<0||preview>200||priceInPaisa===null) return {error:"সঠিক ম্যাগাজিন, নাম, সংখ্যা, মূল্য ও প্রিভিউ সীমা লিখুন।"};
  try {
    const db=getDatabase(), [upload]=await db.select().from(pdfUploads).where(and(eq(pdfUploads.id,uploadId),eq(pdfUploads.userId,user.id))).limit(1);
    if(!upload) return {error:"আপলোডের সময় শেষ হয়েছে। আবার চেষ্টা করুন।"};
    const [magazine]=await db.select({id:magazines.id}).from(magazines).where(eq(magazines.id,magazineId)).limit(1);
    if(!magazine) return {error:"ম্যাগাজিনটি পাওয়া যায়নি।"};
    const parts=await db.select().from(pdfUploadChunks).where(eq(pdfUploadChunks.uploadId,uploadId)).orderBy(asc(pdfUploadChunks.part));
    if(parts.length!==Math.ceil(upload.size/PDF_CHUNK_BYTES)||parts.some((part,index)=>part.part!==index || part.data.length!==Math.min(PDF_CHUNK_BYTES,upload.size-index*PDF_CHUNK_BYTES))) return {error:"PDF সম্পূর্ণ আপলোড হয়নি।"};
    const data=Buffer.concat(parts.map(p=>p.data));
    if(data.length!==upload.size||!validPdfHeader(data)) return {error:"সঠিক PDF ফাইল দিন।"};
    let pageCount:number;
    try {pageCount=await countPdfPages(data);} catch (error) {console.error("PDF validation failed:",error instanceof Error ? `${error.name}: ${error.message}` : "unknown error");return {error:"PDF পড়া যায়নি। পাসওয়ার্ড ছাড়া বৈধ PDF দিন (সর্বোচ্চ ২০০ পৃষ্ঠা)।"};}
    const created=await db.transaction(async tx=>{
      const claimed=await tx.delete(pdfUploads).where(and(eq(pdfUploads.id,uploadId),eq(pdfUploads.userId,user.id))).returning({id:pdfUploads.id});
      if(!claimed.length) throw new Error("Upload already used");
      const [issue]=await tx.insert(issues).values({magazineId,title,slug:`issue-${randomUUID()}`,issueNumber,priceInPaisa,previewPageCount:Math.min(preview,pageCount),isPremium:premium,status,pageCount,publishedAt:status==="published"?new Date():null}).returning({id:issues.id});
      await tx.insert(issuePdfs).values({issueId:issue.id,data});
      return issue;
    });
    revalidatePath("/magazines"); revalidatePath("/admin/issues"); return {issueId:created.id};
  } catch {return {error:"সংখ্যাটি সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।"};}
}
export async function changeIssueStatus(_state:{message:string},form:FormData):Promise<{message:string}> {
  await requireRole(["administrator"]);
  const id=String(form.get("id")??""), status=form.get("status")==="published"?"published":"draft";
  if(!validId(id)) return {message:"সংখ্যাটি পাওয়া যায়নি।"};
  try {await getDatabase().update(issues).set({status,publishedAt:status==="published"?new Date():null}).where(eq(issues.id,id));revalidatePath("/magazines");revalidatePath("/admin/issues");return {message:"অবস্থা পরিবর্তন হয়েছে।"};} catch {return {message:"অবস্থা পরিবর্তন করা যায়নি।"};}
}

export async function replaceIssuePdf(form:FormData):Promise<Result> {
  const user=await requireRole(["administrator"]), uploadId=String(form.get("uploadId")??""), issueId=String(form.get("issueId")??"");
  if(!validId(uploadId)||!validId(issueId)) return {error:"সংখ্যা বা আপলোডটি সঠিক নয়।"};
  try {
    const db=getDatabase(), [upload]=await db.select().from(pdfUploads).where(and(eq(pdfUploads.id,uploadId),eq(pdfUploads.userId,user.id))).limit(1);
    if(!upload) return {error:"আপলোডের সময় শেষ হয়েছে। আবার চেষ্টা করুন।"};
    const parts=await db.select().from(pdfUploadChunks).where(eq(pdfUploadChunks.uploadId,uploadId)).orderBy(asc(pdfUploadChunks.part));
    if(parts.length!==Math.ceil(upload.size/PDF_CHUNK_BYTES)||parts.some((part,index)=>part.part!==index || part.data.length!==Math.min(PDF_CHUNK_BYTES,upload.size-index*PDF_CHUNK_BYTES))) return {error:"PDF সম্পূর্ণ আপলোড হয়নি।"};
    const data=Buffer.concat(parts.map(part=>part.data));
    if(data.length!==upload.size||!validPdfHeader(data)) return {error:"সঠিক PDF ফাইল দিন।"};
    let pageCount:number;
    try { pageCount=await countPdfPages(data); } catch { return {error:"PDF পড়া যায়নি। পাসওয়ার্ড ছাড়া বৈধ PDF দিন (সর্বোচ্চ ২০০ পৃষ্ঠা)।"}; }
    await db.transaction(async tx=>{
      const [claimed]=await tx.delete(pdfUploads).where(and(eq(pdfUploads.id,uploadId),eq(pdfUploads.userId,user.id))).returning({id:pdfUploads.id});
      if(!claimed) throw new Error("Upload already used");
      const [issue]=await tx.update(issues).set({pageCount,previewPageCount:sql`LEAST(${issues.previewPageCount}, ${pageCount})`}).where(eq(issues.id,issueId)).returning({id:issues.id});
      if(!issue) throw new Error("Issue not found");
      await tx.insert(issuePdfs).values({issueId,data}).onConflictDoUpdate({target:issuePdfs.issueId,set:{data}});
    });
    revalidatePath("/"); revalidatePath("/magazines"); revalidatePath("/admin/issues"); revalidatePath(`/reader/${issueId}`);
    return {issueId};
  } catch { return {error:"PDF বদলানো যায়নি। আগের PDF অপরিবর্তিত আছে। আবার চেষ্টা করুন।"}; }
}
export async function updateIssueSettings(_state:{message:string},form:FormData):Promise<{message:string}> {
  await requireRole(["administrator"]);
  const id=String(form.get("id")??""), magazineId=String(form.get("magazineId")??""), title=String(form.get("title")??"").trim(), issueNumber=Number(form.get("issueNumber")), preview=Number(form.get("preview")), premium=form.get("premium")==="true", priceInPaisa=parseRupees(String(form.get("price")??""));
  if(!validId(id)||!validId(magazineId)||!title||title.length>200||!Number.isInteger(issueNumber)||issueNumber<1||issueNumber>99999||!Number.isInteger(preview)||preview<0||preview>200||priceInPaisa===null) return {message:"সঠিক ম্যাগাজিন, নাম, সংখ্যা, মূল্য ও প্রিভিউ পৃষ্ঠা লিখুন।"};
  try {
    const db=getDatabase(), [issue]=await db.select({pageCount:issues.pageCount}).from(issues).where(eq(issues.id,id)).limit(1);
    if(!issue||!issue.pageCount||preview>issue.pageCount) return {message:"প্রিভিউ পৃষ্ঠা মোট পৃষ্ঠার বেশি হতে পারে না।"};
    const updated=await db.update(issues).set({magazineId,title,issueNumber,priceInPaisa,previewPageCount:preview,isPremium:premium}).where(and(eq(issues.id,id),gte(issues.pageCount,preview))).returning({id:issues.id});
    if(!updated.length) return {message:"পৃষ্ঠা সংখ্যা পরিবর্তিত হয়েছে। প্রিভিউ সীমা যাচাই করে আবার চেষ্টা করুন।"};
    revalidatePath("/");revalidatePath("/magazines");revalidatePath("/admin/issues");revalidatePath(`/reader/${id}`);return {message:"তথ্য সংরক্ষিত হয়েছে।"};
  } catch {return {message:"তথ্য সংরক্ষণ করা যায়নি।"};}
}
