import Link from "@/app/components/pending-link";
import { desc,eq } from "drizzle-orm";
import { issues,magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { IssueForm,StatusForm,IssueSettings } from "./issue-form";
export const dynamic="force-dynamic";
export default async function IssuesAdmin(){
  await requireRole(["administrator"]);const db=getDatabase();
  const [allMagazines,allIssues]=await Promise.all([db.select({id:magazines.id,title:magazines.title,status:magazines.status}).from(magazines).orderBy(desc(magazines.createdAt)),db.select({id:issues.id,title:issues.title,magazineId:issues.magazineId,issueNumber:issues.issueNumber,status:issues.status,pageCount:issues.pageCount,isPremium:issues.isPremium,preview:issues.previewPageCount,magazineTitle:magazines.title,magazineStatus:magazines.status}).from(issues).innerJoin(magazines,eq(issues.magazineId,magazines.id)).orderBy(desc(issues.createdAt))]);
  return <><div className="panel-head"><div><h2>ম্যাগাজিনের সংখ্যা</h2><span className="muted">PDF আপলোড ও প্রিভিউ সীমা</span></div></div><section className="panel"><h2>নতুন সংখ্যা</h2>{!allMagazines.length && <p>আগে <Link href="/admin/magazines">একটি ম্যাগাজিন তৈরি করুন</Link>।</p>}<IssueForm magazines={allMagazines}/></section><section className="panel"><h2>সকল সংখ্যা</h2>{allIssues.length ? <ul className="content-list">{allIssues.map(issue=><li key={issue.id}><div><strong>{issue.title}</strong><div className="muted">{issue.magazineTitle} · {issue.pageCount} পৃষ্ঠা · {issue.isPremium ? `${issue.preview} পৃষ্ঠা প্রিভিউ` : "বিনামূল্যে"} · {issue.status==="published"?"প্রকাশিত":"খসড়া"}</div>{issue.magazineStatus!=="published" && <p>ম্যাগাজিনটি খসড়া থাকায় এই সংখ্যা পাঠকের কাছে দেখা যাবে না। <Link href="/admin/magazines">ম্যাগাজিন প্রকাশ করুন</Link></p>}{issue.status==="published" && issue.magazineStatus==="published" && <Link href={`/reader/${issue.id}`} target="_blank">পাঠকের প্রিভিউ দেখুন ↗</Link>}{issue.pageCount>0 && <IssueSettings id={issue.id} title={issue.title} issueNumber={issue.issueNumber} magazineId={issue.magazineId} magazines={allMagazines} preview={issue.preview} isPremium={issue.isPremium} pageCount={issue.pageCount}/>}</div><StatusForm id={issue.id} status={issue.status}/></li>)}</ul> : <p>এখনো কোনো সংখ্যা যোগ করা হয়নি।</p>}</section></>;
}
