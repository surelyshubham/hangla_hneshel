import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { issuePdfs, issueReleaseNotices, issueReleases, issues, magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { IssueForm, IssueNoticeForm, IssueSettings, StatusForm } from "./issue-form";

export const dynamic = "force-dynamic";
const number = new Intl.NumberFormat("bn-IN");
const amount = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" });

export default async function IssuesAdmin({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requireRole(["administrator"]);
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const status = params.status === "draft" || params.status === "published" || params.status === "archived" ? params.status : "";
  const page = typeof params.page === "string" && /^\d{1,4}$/.test(params.page) ? Math.max(1, Number(params.page)) : 1;
  const db = getDatabase();
  const [allMagazines, allIssues] = await Promise.all([
    db.select({ id: magazines.id, title: magazines.title, status: magazines.status }).from(magazines).orderBy(desc(magazines.createdAt)),
    db.select({ id: issues.id, title: issues.title, magazineId: issues.magazineId, issueNumber: issues.issueNumber,
      price: issues.priceInPaisa, status: issues.status, pageCount: issues.pageCount, isPremium: issues.isPremium,
      preview: issues.previewPageCount, magazineTitle: magazines.title, magazineStatus: magazines.status,
      hasPdf: sql<boolean>`exists (select 1 from ${issuePdfs} where ${issuePdfs.issueId} = ${issues.id})`,
      pending: sql<number>`(select count(*) from ${issueReleaseNotices} join ${issueReleases} on ${issueReleaseNotices.releaseId} = ${issueReleases.id}
        where ${issueReleases.issueId} = ${issues.id} and ${issueReleaseNotices.acceptedAt} is null and ${issueReleaseNotices.skippedAt} is null)`.mapWith(Number),
    }).from(issues).innerJoin(magazines, eq(issues.magazineId, magazines.id))
      .where(and(status ? eq(issues.status, status) : undefined, q ? or(ilike(issues.title, `%${q}%`), ilike(magazines.title, `%${q}%`)) : undefined))
      .orderBy(desc(issues.createdAt), desc(issues.id)).offset((page-1)*25).limit(26),
  ]);
  const query = `?q=${encodeURIComponent(q)}&status=${status}`;
  return <>
    <div className="panel-head"><h2>ম্যাগাজিনের সংখ্যা</h2><a className="text-link" href="#new-issue">নতুন সংখ্যা যোগ করুন →</a></div>
    <form className="report-filters"><label>নাম দিয়ে খুঁজুন<input name="q" defaultValue={q} maxLength={120} /></label>
      <label>অবস্থা<select name="status" defaultValue={status}><option value="">সব</option><option value="published">প্রকাশিত</option><option value="draft">খসড়া</option><option value="archived">সংরক্ষিত</option></select></label><button className="btn light">খুঁজুন</button></form>
    <div className="panel table-scroll"><table className="table" aria-label="ম্যাগাজিনের সংখ্যা পরিচালনা">
      <thead><tr><th scope="col">সংখ্যা</th><th scope="col">মূল্য</th><th scope="col">PDF ও প্রিভিউ</th><th scope="col">অবস্থা</th><th scope="col">পদক্ষেপ</th></tr></thead>
      <tbody>{allIssues.slice(0,25).map(issue => {
        const publicIssue = issue.status === "published" && issue.magazineStatus === "published" && issue.hasPdf && issue.pageCount > 0;
        return <tr key={issue.id}>
          <th scope="row">{issue.title}<small className="table-detail">{issue.magazineTitle} · সংখ্যা {number.format(issue.issueNumber)}</small></th>
          <td>{issue.price ? amount.format(issue.price / 100) : issue.isPremium ? "মূল্য নির্ধারিত হয়নি" : "বিনামূল্যে"}</td>
          <td>{issue.hasPdf ? `${number.format(issue.pageCount)} পৃষ্ঠা` : "PDF যোগ করুন"}{issue.isPremium && <small className="table-detail">{number.format(issue.preview)} পৃষ্ঠা প্রিভিউ</small>}</td>
          <td>{publicIssue ? "পাঠকের কাছে প্রকাশিত" : "অপ্রকাশিত"}
            {issue.magazineStatus !== "published" && <small className="table-detail"><Link className="text-link" href="/admin/magazines">মূল ম্যাগাজিন প্রকাশ করুন →</Link></small>}
            {publicIssue && <small className="table-detail"><Link href={`/reader/${issue.id}`} className="text-link" target="_blank">পাঠকের প্রিভিউ ↗</Link></small>}
            {issue.pending > 0 && <small className="table-detail">{number.format(issue.pending)}টি ইমেল অপেক্ষমাণ</small>}
          </td>
          <td>
            <IssueSettings id={issue.id} title={issue.title} issueNumber={issue.issueNumber} priceInPaisa={issue.price}
              magazineId={issue.magazineId} magazines={allMagazines} preview={issue.preview} isPremium={issue.isPremium} pageCount={issue.hasPdf ? issue.pageCount : 0} />
            <StatusForm id={issue.id} status={issue.status} />
            {publicIssue && <IssueNoticeForm id={issue.id} />}
          </td>
        </tr>;
      })}</tbody>
    </table>{!allIssues.length && <p>এই তালিকায় কোনো সংখ্যা নেই।</p>}</div>
    <nav className="purchase-actions" aria-label="সংখ্যার তালিকার পৃষ্ঠা">
      {page > 1 && <Link className="text-link" href={`${query}&page=${page-1}`}>← আগের পৃষ্ঠা</Link>}
      {allIssues.length > 25 && <Link className="text-link" href={`${query}&page=${page+1}`}>পরের পৃষ্ঠা →</Link>}
    </nav>
    <details className="panel" id="new-issue" open>
      <summary>নতুন সংখ্যা</summary>
      {!allMagazines.length && <p>আগে <Link href="/admin/magazines">একটি ম্যাগাজিন তৈরি করুন</Link>।</p>}
      <IssueForm magazines={allMagazines} />
    </details>
  </>;
}
