import Image from "next/image";
import Link from "@/app/components/pending-link";
import { cashfreeConfigured } from "@/lib/cashfree";

type Issue={id:string;title:string;magazineTitle:string;issueNumber:number;priceInPaisa:number;pageCount:number;isPremium:boolean;previewPageCount:number;hasCover:boolean};
export default function IssueCard({issue}:{issue:Issue}) {
  const canShowCover=issue.pageCount>0 && (!issue.isPremium || issue.previewPageCount>0);
  return <article className="issue-card">
    {issue.hasCover || canShowCover ? <Image className="issue-card-cover" src={issue.hasCover ? `/api/issues/${issue.id}/cover` : `/api/issues/${issue.id}/pages/1`} alt="" width={600} height={800} unoptimized /> : <div className="issue-card-placeholder" aria-hidden="true">✿</div>}
    <div className="issue-card-copy"><span className="eyebrow">{issue.magazineTitle} · সংখ্যা {new Intl.NumberFormat("bn-BD").format(issue.issueNumber)}</span><h3><Link href={`/reader/${issue.id}`}>{issue.title}</Link></h3><p>{new Intl.NumberFormat("bn-BD").format(issue.pageCount)} পৃষ্ঠা · {issue.isPremium ? "বিনামূল্যে প্রিভিউ" : "বিনামূল্যে পড়ুন"}</p>{issue.isPremium && issue.priceInPaisa>0 && <p>মূল্য: {new Intl.NumberFormat("bn-IN",{style:"currency",currency:"INR"}).format(issue.priceInPaisa/100)} · {cashfreeConfigured()?<Link className="text-link" href={`/checkout/issue/${issue.id}`}>কিনুন</Link>:"ক্রয় শীঘ্রই চালু হবে"}</p>}<Link href={`/reader/${issue.id}`} className="text-link" aria-label={`${issue.isPremium ? "প্রিভিউ পড়ুন" : "পড়তে শুরু করুন"}: ${issue.title}`}>{issue.isPremium ? "প্রিভিউ পড়ুন" : "পড়তে শুরু করুন"} →</Link></div>
  </article>;
}
