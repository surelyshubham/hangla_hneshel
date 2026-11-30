import Link from "@/app/components/pending-link";
import AdSlot from "@/app/components/ad-slot";
import PublicHeader from "@/app/components/public-header";

export const dynamic = "force-dynamic";
export default function SubscribePage() {
  return <><PublicHeader/><main className="shell section"><Link className="text-link" href="/">← হোমে ফিরুন</Link><span className="eyebrow" style={{display:"block",marginTop:32}}>সদস্য হোন</span><h1 className="section-title">আপনার পড়ার পরের অধ্যায়</h1><p className="muted">সাবস্ক্রিপশন প্ল্যান ও মূল্য চূড়ান্ত হলে এখানে দেখানো হবে।</p><div className="feature-card" style={{maxWidth:560,marginTop:24}}><h3>শিগগিরই আসছে</h3><p>সাবস্ক্রিপশন ও ম্যাগাজিনের প্রিভিউ শীঘ্রই চালু হবে।</p><Link className="btn dark" href="/magazines">ম্যাগাজিন ঘুরে দেখুন</Link></div><AdSlot className="ad-spaced" /></main></>;
}
