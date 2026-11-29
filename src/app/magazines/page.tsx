import Link from "next/link";
import { publishedMagazines } from "@/lib/content-queries";
import AdSlot from "@/app/components/ad-slot";
import PublicHeader from "@/app/components/public-header";
export const dynamic = "force-dynamic";
export default async function MagazinesPage() {
  const items = await publishedMagazines();
  return <><PublicHeader/><main className="shell section"><Link className="text-link" href="/">← হোমে ফিরুন</Link><div className="page-intro"><span className="eyebrow">ডিজিটাল সংগ্রহ</span><h1 className="section-title">সব ম্যাগাজিন</h1></div>{items.length ? <div className="cards">{items.map((item,index)=><article key={item.id}><div className={`issue-cover ${["saffron","rose","sage"][index%3]}`}><div className="cover-orbit">{item.title}</div></div><div className="issue-info"><h3>{item.title}</h3><p>{item.description}</p></div></article>)}</div> : <div className="empty-state"><h2>ম্যাগাজিন শীঘ্রই আসছে</h2><p>নতুন প্রকাশনা এখানে দেখা যাবে।</p></div>}<p><Link className="text-link" href="/reader">ম্যাগাজিন রিডারের নমুনা দেখুন →</Link></p><AdSlot className="ad-spaced" /></main></>;
}
