"use server";

import { randomUUID } from "node:crypto";
import { and, asc, eq, lt, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { issueCovers, issuePdfs, issues, magazines, pdfUploadChunks, pdfUploads } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { countPdfPages } from "@/lib/pdf-server";
import { MAX_PDF_BYTES, PDF_CHUNK_BYTES, validPdfHeader } from "@/lib/reader-rules";
import { prepareAdminImage } from "@/lib/admin-image";
import { parseRupees } from "@/lib/price-rules";
import { publishedIssuesTag } from "@/lib/issue-queries";
import { dispatchIssueReleases, queueIssueRelease } from "@/lib/issue-notices";

const validId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const invalidDetails = "সঠিক ম্যাগাজিন, নাম, সংখ্যা, মূল্য ও প্রিভিউ সীমা লিখুন।";
type Result = { error?: string; uploadId?: string; issueId?: string; message?: string };

function refreshIssuePages(id: string) {
  revalidateTag(publishedIssuesTag);
  revalidatePath("/");
  revalidatePath("/magazines");
  revalidatePath("/admin/issues");
  revalidatePath(`/reader/${id}`);
}

export async function saveIssueCover(_state: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  if (!validId(id)) return { message: "সংখ্যাটি পাওয়া যায়নি।" };
  try {
    const imageData = await prepareAdminImage(form.get("image"));
    await getDatabase().insert(issueCovers).values({ issueId: id, imageData })
      .onConflictDoUpdate({ target: issueCovers.issueId, set: { imageData } });
    refreshIssuePages(id);
    return { message: "প্রচ্ছদের ছবি সংরক্ষিত হয়েছে।" };
  } catch { return { message: "ছবি সংরক্ষণ করা যায়নি। JPEG, PNG বা WebP (সর্বোচ্চ ৭০০ KB) দিন।" }; }
}

export async function removeIssueCover(_state: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  if (!validId(id)) return { message: "সংখ্যাটি পাওয়া যায়নি।" };
  try {
    await getDatabase().delete(issueCovers).where(eq(issueCovers.issueId, id));
    refreshIssuePages(id);
    return { message: "প্রচ্ছদের ছবি সরানো হয়েছে।" };
  } catch { return { message: "ছবি সরানো যায়নি।" }; }
}

export async function startPdfUpload(size: number): Promise<Result> {
  const user = await requireRole(["administrator"]);
  if (!Number.isSafeInteger(size) || size < 5 || size > MAX_PDF_BYTES) return { error: "PDF সর্বোচ্চ ২০ MB হতে হবে।" };
  try {
    const db = getDatabase();
    await db.delete(pdfUploads).where(lt(pdfUploads.createdAt, new Date(Date.now() - 86400000)));
    const [upload] = await db.insert(pdfUploads).values({ userId: user.id, size }).returning({ id: pdfUploads.id });
    return { uploadId: upload.id };
  } catch { return { error: "আপলোড শুরু করা যায়নি। আবার চেষ্টা করুন।" }; }
}

export async function uploadPdfChunk(form: FormData): Promise<Result> {
  const user = await requireRole(["administrator"]);
  const uploadId = String(form.get("uploadId") ?? "");
  const part = Number(form.get("part"));
  const file = form.get("chunk");
  if (!validId(uploadId) || !Number.isInteger(part) || part < 0 || !(file instanceof File)) {
    return { error: "আপলোডের অংশটি সঠিক নয়।" };
  }
  try {
    const db = getDatabase();
    const [upload] = await db.select().from(pdfUploads)
      .where(and(eq(pdfUploads.id, uploadId), eq(pdfUploads.userId, user.id))).limit(1);
    if (!upload || part >= Math.ceil(upload.size / PDF_CHUNK_BYTES) ||
      file.size !== Math.min(PDF_CHUNK_BYTES, upload.size - part * PDF_CHUNK_BYTES)) {
      return { error: "আপলোডের অংশটি সঠিক নয়।" };
    }
    const data = Buffer.from(await file.arrayBuffer());
    await db.insert(pdfUploadChunks).values({ uploadId, part, data })
      .onConflictDoUpdate({ target: [pdfUploadChunks.uploadId, pdfUploadChunks.part], set: { data } });
    return {};
  } catch { return { error: "PDF আপলোড করা যায়নি।" }; }
}

function issueFields(form: FormData) {
  const title = String(form.get("title") ?? "").trim();
  const magazineId = String(form.get("magazineId") ?? "");
  const issueNumber = Number(form.get("issueNumber"));
  const preview = Number(form.get("preview"));
  const priceInPaisa = parseRupees(String(form.get("price") ?? ""));
  if (!validId(magazineId) || !title || title.length > 200 || !Number.isInteger(issueNumber) ||
    issueNumber < 1 || issueNumber > 99999 || !Number.isInteger(preview) || preview < 0 || preview > 200 || priceInPaisa === null) return null;
  return { magazineId, title, issueNumber, preview, priceInPaisa, isPremium: form.get("premium") === "true" };
}

function priceIsValid(fields: NonNullable<ReturnType<typeof issueFields>>, preview: number, pages: number) {
  return fields.priceInPaisa === 0 || (fields.isPremium && preview < pages);
}

async function readUpload(uploadId: string, userId: string) {
  const db = getDatabase();
  const [upload] = await db.select().from(pdfUploads)
    .where(and(eq(pdfUploads.id, uploadId), eq(pdfUploads.userId, userId))).limit(1);
  if (!upload) return { error: "আপলোডের সময় শেষ হয়েছে। আবার চেষ্টা করুন।" } as const;
  const parts = await db.select().from(pdfUploadChunks).where(eq(pdfUploadChunks.uploadId, uploadId)).orderBy(asc(pdfUploadChunks.part));
  if (parts.length !== Math.ceil(upload.size / PDF_CHUNK_BYTES) || parts.some(({ part, data }, index) =>
    part !== index || data.length !== Math.min(PDF_CHUNK_BYTES, upload.size - index * PDF_CHUNK_BYTES))) {
    return { error: "PDF সম্পূর্ণ আপলোড হয়নি।" } as const;
  }
  const data = Buffer.concat(parts.map(part => part.data));
  if (!validPdfHeader(data)) return { error: "সঠিক PDF ফাইল দিন।" } as const;
  try { return { data, pageCount: await countPdfPages(data) }; }
  catch { return { error: "PDF পড়া যায়নি। পাসওয়ার্ড ছাড়া বৈধ PDF দিন (সর্বোচ্চ ২০০ পৃষ্ঠা)।" } as const; }
}

type IssueTransaction = Parameters<Parameters<ReturnType<typeof getDatabase>["transaction"]>[0]>[0];
async function claimUpload(tx: IssueTransaction, uploadId: string, userId: string) {
  const [claimed] = await tx.delete(pdfUploads).where(and(eq(pdfUploads.id, uploadId), eq(pdfUploads.userId, userId))).returning({ id: pdfUploads.id });
  if (!claimed) throw new Error("Upload already used");
}

export async function finishPdfUpload(form: FormData): Promise<Result> {
  const user = await requireRole(["administrator"]);
  const uploadId = String(form.get("uploadId") ?? "");
  const fields = issueFields(form);
  const requestedPublish = form.get("status") === "published";
  if (!fields || (uploadId && !validId(uploadId))) return { error: invalidDetails };
  if (requestedPublish && !uploadId) return { error: "প্রকাশের আগে একটি PDF দিন।" };
  const { preview, ...values } = fields;
  try {
    const upload = uploadId ? await readUpload(uploadId, user.id) : null;
    if (upload && "error" in upload) return upload;
    const previewPageCount = upload ? Math.min(preview, upload.pageCount) : preview;
    if (upload && !priceIsValid(fields, previewPageCount, upload.pageCount)) return { error: "মূল্য রাখতে প্রিমিয়াম বেছে নিন এবং কিছু পৃষ্ঠা লক রাখুন।" };
    const result = await getDatabase().transaction(async tx => {
      const [parent] = await tx.select({ status: magazines.status }).from(magazines).where(eq(magazines.id, fields.magazineId)).for("share");
      if (!parent) return { error: "ম্যাগাজিনটি পাওয়া যায়নি।" };
      const published = requestedPublish && parent.status === "published";
      if (upload) await claimUpload(tx, uploadId, user.id);
      const [issue] = await tx.insert(issues).values({
        ...values, slug: `issue-${randomUUID()}`, previewPageCount, pageCount: upload?.pageCount ?? 0,
        status: published ? "published" : "draft", publishedAt: published ? new Date() : null,
      }).returning({ id: issues.id });
      if (upload) await tx.insert(issuePdfs).values({ issueId: issue.id, data: upload.data });
      const notify = published && await queueIssueRelease(tx, issue.id, "first");
      return { issueId: issue.id, notify, message: published ? "সংখ্যা প্রকাশিত হয়েছে।"
        : requestedPublish ? "খসড়া সংরক্ষিত হয়েছে। প্রকাশ করতে আগে ম্যাগাজিনটি প্রকাশ করুন।" : "খসড়া সংরক্ষিত হয়েছে।" };
    });
    if (result.issueId) {
      refreshIssuePages(result.issueId);
      if (result.notify) { const id = result.issueId; after(() => dispatchIssueReleases(id)); }
    }
    return result;
  } catch { return { error: "সংখ্যাটি সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" }; }
}

export async function changeIssueStatus(_state: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  const status = form.get("status") === "published" ? "published" : "draft";
  if (!validId(id)) return { message: "সংখ্যাটি পাওয়া যায়নি।" };
  try {
    const result = await getDatabase().transaction(async tx => {
      if (status === "published") {
        const [row] = await tx.select({ magazineStatus: magazines.status, pageCount: issues.pageCount, preview: issues.previewPageCount,
          price: issues.priceInPaisa, premium: issues.isPremium,
          hasPdf: sql<boolean>`exists (select 1 from ${issuePdfs} where ${issuePdfs.issueId} = ${issues.id})` })
          .from(issues).innerJoin(magazines, eq(issues.magazineId, magazines.id)).where(eq(issues.id, id)).for("update", { of: issues }).limit(1);
        if (!row?.hasPdf || !row.pageCount) return { message: "প্রকাশের আগে একটি PDF সংরক্ষণ করুন।" };
        if (row.magazineStatus !== "published") return { message: "প্রথমে মূল ম্যাগাজিনটি প্রকাশ করুন।" };
        if (row.price > 0 && (!row.premium || row.preview >= row.pageCount)) return { message: "মূল্য রাখতে প্রিমিয়াম বেছে নিন এবং কিছু পৃষ্ঠা লক রাখুন।" };
      }
      const [updated] = await tx.update(issues).set({ status, publishedAt: status === "published" ? new Date() : null })
        .where(eq(issues.id, id)).returning({ id: issues.id });
      if (!updated) return { message: "সংখ্যাটি পাওয়া যায়নি।" };
      const notify = status === "published" && await queueIssueRelease(tx, id, "first");
      return { updated: true, notify, message: status === "published" ? "সংখ্যা প্রকাশিত হয়েছে।" : "সংখ্যা খসড়ায় রাখা হয়েছে।" };
    });
    if (result.updated) refreshIssuePages(id);
    if (result.notify) after(() => dispatchIssueReleases(id));
    return { message: result.message };
  } catch { return { message: "অবস্থা পরিবর্তন করা যায়নি।" }; }
}

export async function updateIssueSettings(form: FormData): Promise<Result> {
  await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  const fields = issueFields(form);
  if (!fields || !validId(id)) return { error: invalidDetails };
  const { preview, ...values } = fields;
  try {
    const result = await getDatabase().transaction(async tx => {
      const [issue] = await tx.select({ pageCount: issues.pageCount, status: issues.status, magazineId: issues.magazineId })
        .from(issues).where(eq(issues.id, id)).for("update");
      if (!issue) return { error: "সংখ্যাটি পাওয়া যায়নি।" };
      if (issue.magazineId !== fields.magazineId && issue.status === "published") {
        const [parent] = await tx.select({ status: magazines.status }).from(magazines).where(eq(magazines.id, fields.magazineId)).for("share");
        if (parent?.status !== "published") return { error: "প্রকাশিত সংখ্যা সরাতে একটি প্রকাশিত ম্যাগাজিন বেছে নিন।" };
      }
      if (issue.pageCount && preview > issue.pageCount) return { error: "প্রিভিউ পৃষ্ঠা মোট পৃষ্ঠার বেশি হতে পারে না।" };
      if ((issue.pageCount || issue.status === "published") && !priceIsValid(fields, preview, issue.pageCount)) return { error: "মূল্য রাখতে প্রিমিয়াম বেছে নিন এবং কিছু পৃষ্ঠা লক রাখুন।" };
      await tx.update(issues).set({ ...values, previewPageCount: preview }).where(eq(issues.id, id));
      return { issueId: id, message: "সংখ্যার তথ্য সংরক্ষিত হয়েছে।" };
    });
    if (result.issueId) refreshIssuePages(id);
    return result;
  } catch { return { error: "সংখ্যাটি সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" }; }
}

export async function replaceIssuePdf(form: FormData): Promise<Result> {
  const user = await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  const uploadId = String(form.get("uploadId") ?? "");
  if (!validId(id) || !validId(uploadId)) return { error: "সঠিক PDF নির্বাচন করুন।" };
  try {
    const upload = await readUpload(uploadId, user.id);
    if ("error" in upload) return upload;
    const result = await getDatabase().transaction(async tx => {
      const [issue] = await tx.select({ preview: issues.previewPageCount, price: issues.priceInPaisa, premium: issues.isPremium })
        .from(issues).where(eq(issues.id, id)).for("update").limit(1);
      if (!issue) return { error: "সংখ্যাটি পাওয়া যায়নি।" };
      const previewPageCount = Math.min(issue.preview, upload.pageCount);
      if (issue.price > 0 && (!issue.premium || previewPageCount >= upload.pageCount)) return { error: "মূল্য রাখতে নতুন PDF-এ কিছু পৃষ্ঠা লক থাকতে হবে। আগে প্রিভিউ সীমা বদলান।" };
      await claimUpload(tx, uploadId, user.id);
      await tx.insert(issuePdfs).values({ issueId: id, data: upload.data }).onConflictDoUpdate({ target: issuePdfs.issueId, set: { data: upload.data } });
      await tx.update(issues).set({ pageCount: upload.pageCount, previewPageCount }).where(eq(issues.id, id));
      return { issueId: id, message: "নতুন PDF সংরক্ষিত হয়েছে।" };
    });
    if (result.issueId) refreshIssuePages(id);
    return result;
  } catch { return { error: "PDF বদলানো যায়নি। আবার চেষ্টা করুন।" }; }
}

export async function sendIssueUpdate(_state: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  if (!validId(id)) return { message: "সংখ্যাটি পাওয়া যায়নি।" };
  const queued = await getDatabase().transaction(tx => queueIssueRelease(tx, id, "revision"));
  after(() => dispatchIssueReleases(id));
  return { message: queued ? "সংশোধিত সংখ্যার বার্তা পাঠানোর জন্য রাখা হয়েছে।" : "নতুন PDF নেই। অপেক্ষমাণ বার্তা আবার পাঠানোর চেষ্টা হবে।" };
}
