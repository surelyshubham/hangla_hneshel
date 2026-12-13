import Link from "@/app/components/pending-link";
import { cashfreeConfigured } from "@/lib/cashfree";
import IssueCover from "./issue-cover";

type Issue={id:string;title:string;magazineTitle:string;issueNumber:number;priceInPaisa:number;pageCount:number;isPremium:boolean;previewPageCount:number;hasCover:boolean};
export default function IssueCard({issue}:{issue:Issue}) {
  return <article className="issue-card">
    <IssueCover id={issue.id} title={issue.title} hasCover={issue.hasCover} />
    <div className="issue-card-copy"><span className="eyebrow">{issue.magazineTitle} · সংখ্যা {new Intl.NumberFormat("bn-BD").format(issue.issueNumber)}</span><h3><Link href={`/reader/${issue.id}`}>{issue.title}</Link></h3><p>{new Intl.NumberFormat("bn-BD").format(issue.pageCount)} পৃষ্ঠা · {issue.isPremium ? "বিনামূল্যে প্রিভিউ" : "বিনামূল্যে পড়ুন"}</p>{issue.isPremium && issue.priceInPaisa>0 && <p>মূল্য: {new Intl.NumberFormat("bn-IN",{style:"currency",currency:"INR"}).format(issue.priceInPaisa/100)} · {cashfreeConfigured()?<Link className="text-link" href={`/checkout/issue/${issue.id}`}>কিনুন</Link>:"ক্রয় শীঘ্রই চালু হবে"}</p>}<Link href={`/reader/${issue.id}`} className="text-link" aria-label={`${issue.isPremium ? "প্রিভিউ পড়ুন" : "পড়তে শুরু করুন"}: ${issue.title}`}>{issue.isPremium ? "প্রিভিউ পড়ুন" : "পড়তে শুরু করুন"} →</Link></div>
  </article>;
}
