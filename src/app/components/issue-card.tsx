import Link from "@/app/components/pending-link";
import type { ProductCheckoutAccess } from "@/lib/cashfree";
import { issueCanBePurchased } from "@/lib/reader-rules";
import { productCheckoutMessage } from "@/lib/payment-rules";
import IssueCover from "./issue-cover";

type Issue={id:string;title:string;magazineTitle:string;issueNumber:number;priceInPaisa:number;pageCount:number;isPremium:boolean;previewPageCount:number;hasCover:boolean};
export default function IssueCard({ issue, checkout, sandbox }: { issue: Issue; checkout: ProductCheckoutAccess; sandbox: boolean }) {
  const canPurchase = issueCanBePurchased(issue);
  const preview = new Intl.NumberFormat("bn-BD").format(issue.previewPageCount);
  return <article className="issue-card">
    <IssueCover id={issue.id} title={issue.title} hasCover={issue.hasCover} />
    <div className="issue-card-copy">
      <span className="eyebrow">{issue.magazineTitle} · সংখ্যা {new Intl.NumberFormat("bn-BD").format(issue.issueNumber)}</span>
      <h3><Link href={`/reader/${issue.id}`}>{issue.title}</Link></h3>
      <p>{new Intl.NumberFormat("bn-BD").format(issue.pageCount)} পৃষ্ঠা · {issue.isPremium ? `${preview} পৃষ্ঠা বিনামূল্যে` : "বিনামূল্যে পড়ুন"}</p>
      {canPurchase && <p>মূল্য {new Intl.NumberFormat("bn-IN", { style:"currency", currency:"INR" }).format(issue.priceInPaisa / 100)}{sandbox && " · পরীক্ষামূলক মূল্য"}</p>}
      <div className="popup-inline-links">
        <Link href={`/reader/${issue.id}`} className="text-link" aria-label={`${issue.isPremium ? "প্রিভিউ পড়ুন" : "পড়তে শুরু করুন"}: ${issue.title}`}>{issue.isPremium ? "প্রিভিউ পড়ুন" : "পড়তে শুরু করুন"} →</Link>
        {canPurchase && (checkout === "ready" || checkout === "sign-in"
          ? <Link className="text-link" href={`/checkout/issue/${issue.id}`}>{checkout === "sign-in" ? "কিনতে লগইন করুন" : "কিনুন"}</Link>
          : <small>{productCheckoutMessage[checkout]}</small>)}
      </div>
    </div>
  </article>;
}
