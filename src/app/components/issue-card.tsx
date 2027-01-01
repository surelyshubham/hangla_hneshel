import Link from "@/app/components/pending-link";
import { issueCanBePurchased } from "@/lib/reader-rules";
import { productCheckoutMessage } from "@/lib/payment-rules";
import { formatPostDate } from "@/lib/editorial-dates";
import type { PublishedIssue } from "@/lib/issue-queries";
import IssueCover from "./issue-cover";

export default function IssueCard({ issue, checkoutEnabled, sandbox, showPublishedDate = false }: {
  issue: PublishedIssue; checkoutEnabled: boolean; sandbox: boolean; showPublishedDate?: boolean;
}) {
  const canPurchase = issueCanBePurchased(issue);
  const preview = new Intl.NumberFormat("bn-BD").format(issue.previewPageCount);
  return <article className="issue-card">
    <IssueCover id={issue.id} title={issue.title} hasCover={issue.hasCover} />
    <div className="issue-card-copy">
      <span className="eyebrow">{issue.magazineTitle} · সংখ্যা {new Intl.NumberFormat("bn-BD").format(issue.issueNumber)}</span>
      <h3><Link href={`/reader/${issue.id}`}>{issue.title}</Link></h3>
      {showPublishedDate && issue.publishedAt && (
        <p>প্রকাশিত <time dateTime={issue.publishedAt}>{formatPostDate(new Date(issue.publishedAt))}</time></p>
      )}
      <p>{new Intl.NumberFormat("bn-BD").format(issue.pageCount)} পৃষ্ঠা · {issue.isPremium ? `${preview} পৃষ্ঠা বিনামূল্যে` : "বিনামূল্যে পড়ুন"}</p>
      {canPurchase && <p>মূল্য {new Intl.NumberFormat("bn-IN", { style:"currency", currency:"INR" }).format(issue.priceInPaisa / 100)}{sandbox && " · পরীক্ষামূলক মূল্য"}</p>}
      <div className="purchase-actions">
        {canPurchase && checkoutEnabled && <Link className="btn dark" href={`/checkout/issue/${issue.id}`}>এখনই কিনুন</Link>}
        <Link href={`/reader/${issue.id}`} className="text-link" aria-label={`${issue.isPremium ? "প্রিভিউ পড়ুন" : "পড়তে শুরু করুন"}: ${issue.title}`}>{issue.isPremium ? "প্রিভিউ পড়ুন" : "পড়তে শুরু করুন"} →</Link>
      </div>
      {canPurchase && !checkoutEnabled && <small>{productCheckoutMessage.closed}</small>}
    </div>
  </article>;
}
