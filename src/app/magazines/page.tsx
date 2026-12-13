import Link from "@/app/components/pending-link";
import { getProductCheckoutAccess } from "@/lib/authorization";
import AdSlot from "@/app/components/ad-slot";
import PublicHeader from "@/app/components/public-header";
import SiteFooter from "@/app/components/site-footer";
import { publishedIssues } from "@/lib/issue-queries";
import IssueCard from "@/app/components/issue-card";
export const dynamic = "force-dynamic";
export default async function MagazinesPage() {
  const [issues, checkout] = await Promise.all([publishedIssues(), getProductCheckoutAccess("issue")]);
  return <><PublicHeader/><main className="shell section">
    <Link className="text-link" href="/">← হোমে ফিরুন</Link>
    <div className="page-intro"><span className="eyebrow">ডিজিটাল সংগ্রহ</span><h1 className="section-title">সব ম্যাগাজিন</h1></div>
    {issues.length ? <section className="issue-list"><h2>প্রকাশিত সংখ্যা</h2><div className="cards">
      {issues.map(issue=><IssueCard key={issue.id} issue={issue} checkout={checkout} sandbox={process.env.CASHFREE_ENV === "sandbox"}/>)}
    </div></section> : <div className="empty-state">
      <h2>ম্যাগাজিন শীঘ্রই আসছে</h2>
      <Link className="text-link" href="/reader">ম্যাগাজিন রিডারের নমুনা দেখুন →</Link>
    </div>}
    <AdSlot className="ad-spaced" />
  </main><SiteFooter/></>;
}
