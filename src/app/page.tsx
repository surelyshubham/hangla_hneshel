import Link from "@/app/components/pending-link";
import Image from "next/image";
import { publishedStories } from "@/lib/content-queries";
import { publishedIssues } from "@/lib/issue-queries";
import IssueCard from "./components/issue-card";
import SiteHeader from "./components/public-header";
import AdSlot from "./components/ad-slot";
import HeroSlider from "./components/hero-slider";
import { heroSlides } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { asc,eq } from "drizzle-orm";

export const dynamic = "force-dynamic";
export default async function Home() {
  const [issues, stories, slides] = await Promise.all([publishedIssues(3), publishedStories(),getDatabase().select({id:heroSlides.id,title:heroSlides.title,description:heroSlides.description,linkText:heroSlides.linkText,href:heroSlides.href}).from(heroSlides).where(eq(heroSlides.active,true)).orderBy(asc(heroSlides.position),asc(heroSlides.createdAt))]);
  return <>
    <SiteHeader />
    <main>
      {slides.length ? <HeroSlider slides={slides}/> : <section className="shell hero"><div><span className="eyebrow">বাংলার স্বাদের ডিজিটাল ঠিকানা</span><h1>প্রতিটি পাতায়<br/>ঘরের গন্ধ।</h1><p>রান্না, সংস্কৃতি আর মানুষের গল্পে সাজানো আমাদের ডিজিটাল ম্যাগাজিন। পড়ুন, আবিষ্কার করুন, নিজের করে নিন।</p><div className="hero-cta"><a className="btn dark" href="#issues">সংখ্যাগুলো দেখুন</a><Link className="btn light" href="/subscribe">সাবস্ক্রিপশন জানুন</Link></div></div><div className="hero-art"><div className="hero-stamp">পাতায় পাতায়<br/>বাংলার স্বাদ</div></div></section>}
      <section className="section shell" id="issues"><div className="section-head"><div><span className="eyebrow">পড়ার জন্য বেছে নিন</span><h2 className="section-title">নতুন সংখ্যা</h2></div><Link href="/magazines" className="text-link">সব সংখ্যা দেখুন →</Link></div>{issues.length ? <div className="cards">{issues.map(issue=><IssueCard key={issue.id} issue={issue}/>)}</div> : <p className="muted">নতুন সংখ্যা শীঘ্রই আসছে।</p>}</section>
      <div className="shell"><AdSlot /></div>
      <section className="paper-band" id="about"><div className="shell feature-grid"><div><span className="eyebrow">আপনার পড়ার সঙ্গী</span><h2 className="section-title">একটি সাবস্ক্রিপশনে,<br/>অনেক গল্পের দরজা।</h2><p className="muted">নতুন সংখ্যা, পুরনো প্রিয় রেসিপি আর নির্বাচিত বিশেষ লেখা—সব এক জায়গায়।</p><Link className="btn dark" href="/subscribe">সাবস্ক্রিপশন দেখুন</Link></div><div className="feature-card"><h3>পড়া শুরু করুন নিজের মতো</h3><p>প্রতিটি সংখ্যার প্রথম কয়েকটি পাতা বিনামূল্যে দেখে নিন। ভালো লাগলে কিনুন, অথবা সাবস্ক্রিপশনে খুলে নিন পুরো সংগ্রহ।</p><div className="steps"><div className="step"><b>০১ · আবিষ্কার</b><span>পছন্দের সংখ্যা খুঁজুন</span></div><div className="step"><b>০২ · প্রিভিউ</b><span>পাতা উল্টে দেখে নিন</span></div><div className="step"><b>০৩ · উপভোগ</b><span>যেখানেই, যখনই</span></div></div></div></div></section>
      <section className="section shell" id="stories"><div className="section-head"><div><span className="eyebrow">ম্যাগাজিনের বাইরেও</span><h2 className="section-title">গল্পের পাতায়</h2></div><Link href="/stories" className="text-link">সব লেখা →</Link></div>{stories.length ? <div className="blog-row">{stories.slice(0,3).map(story=><article className="blog-card" key={story.id}><span className="eyebrow">গল্প</span><h3>{story.title}</h3><p>{story.excerpt}</p><Link className="text-link" href={`/stories/${story.slug}`}>লেখাটি পড়ুন →</Link></article>)}</div> : <p className="muted">নতুন গল্প শীঘ্রই আসছে।</p>}</section>
      <section className="shell"><div className="newsletter"><div><h2>চিঠির বাক্সে থাকুক নতুন গল্প</h2><p>নতুন সংখ্যা আর রান্নার গল্পের খবর পৌঁছে যাবে আপনার ইমেলে।</p></div><span className="newsletter-note">নিউজলেটার শীঘ্রই আসছে</span></div></section>
    </main><footer className="footer"><div className="shell footer-row"><div><Link className="brand-logo footer-logo" href="/" aria-label="হ্যাংলা হেঁশেল — হোম"><Image src="/hangla-logo.jpg" alt="হ্যাংলা হেঁশেল" width={576} height={237} /></Link><div>বাংলার স্বাদ, গল্প আর স্মৃতির ঠিকানা।</div></div><div className="footer-links"><a href="#about">আমাদের কথা</a><Link href="/stories">গল্প</Link><Link href="/magazines">ম্যাগাজিন</Link></div><span>© ২০২৬ হ্যাংলা হেঁশেল</span></div></footer>
  </>;
}
