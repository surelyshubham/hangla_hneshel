import { desc, eq, sql } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { issuePdfs, issues, magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { IssueForm, IssueSettings, StatusForm } from "./issue-form";

export const dynamic = "force-dynamic";
const number = new Intl.NumberFormat("bn-IN");
const amount = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" });

export default async function IssuesAdmin() {
  await requireRole(["administrator"]);
  const db = getDatabase();
  const [allMagazines, allIssues] = await Promise.all([
    db.select({ id: magazines.id, title: magazines.title, status: magazines.status }).from(magazines).orderBy(desc(magazines.createdAt)),
    db.select({
      id: issues.id, title: issues.title, magazineId: issues.magazineId, issueNumber: issues.issueNumber,
      priceInPaisa: issues.priceInPaisa, status: issues.status, pageCount: issues.pageCount,
      isPremium: issues.isPremium, preview: issues.previewPageCount, magazineTitle: magazines.title,
      magazineStatus: magazines.status,
      hasPdf: sql<boolean>`exists (select 1 from ${issuePdfs} where ${issuePdfs.issueId} = ${issues.id})`,
    }).from(issues).innerJoin(magazines,eq(issues.magazineId,magazines.id)).orderBy(desc(issues.createdAt)),
  ]);

  return <>
    <div className="panel-head"><h2>ম্যাগাজিনের সংখ্যা</h2></div>
    <section className="panel">
      <h2>নতুন সংখ্যা</h2>
      {!allMagazines.length && <p>আগে <Link href="/admin/magazines">একটি ম্যাগাজিন তৈরি করুন</Link>।</p>}
      <IssueForm magazines={allMagazines} />
    </section>
    <section className="panel">
      <h2>সকল সংখ্যা</h2>
      {allIssues.length ? <ul className="content-list">{allIssues.map(issue => {
        const publicIssue = issue.status === "published" && issue.magazineStatus === "published" && issue.hasPdf && issue.pageCount > 0;
        return <li key={issue.id}>
          <div>
            <strong>{issue.title}</strong>
            <div className="muted">{issue.magazineTitle} · {number.format(issue.pageCount)} পৃষ্ঠা · {issue.isPremium ? `${number.format(issue.preview)} পৃষ্ঠা প্রিভিউ` : "বিনামূল্যে"}</div>
            <div>{issue.priceInPaisa > 0 ? amount.format(issue.priceInPaisa / 100) : issue.isPremium ? "মূল্য নির্ধারিত হয়নি" : "বিনামূল্যে"} · {publicIssue ? "পাঠকের কাছে প্রকাশিত" : "পাঠকের কাছে অপ্রকাশিত"}</div>
            {issue.magazineStatus !== "published" && <p>মূল ম্যাগাজিন খসড়ায় আছে। <Link className="text-link" href="/admin/magazines">ম্যাগাজিন প্রকাশ করুন</Link></p>}
            {!issue.hasPdf && <p>প্রকাশের আগে PDF সংরক্ষণ করুন।</p>}
            {publicIssue && <Link className="text-link" href={`/reader/${issue.id}`} target="_blank">পাঠকের প্রিভিউ দেখুন ↗</Link>}
            <IssueSettings id={issue.id} title={issue.title} issueNumber={issue.issueNumber} priceInPaisa={issue.priceInPaisa}
              magazineId={issue.magazineId} magazines={allMagazines} preview={issue.preview} isPremium={issue.isPremium} pageCount={issue.hasPdf ? issue.pageCount : 0}/>
          </div>
          <StatusForm id={issue.id} status={issue.status} />
        </li>;
      })}</ul> : <p>এখনো কোনো সংখ্যা যোগ করা হয়নি।</p>}
    </section>
  </>;
}
