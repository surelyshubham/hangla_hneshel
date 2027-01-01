import Link from "@/app/components/pending-link";
import { homepageStoryBlocks } from "@/lib/home-editorial";
import { homepageIssues } from "@/lib/home-issues";
import IssueCard from "./components/issue-card";
import SiteHeader from "./components/public-header";
import SiteFooter from "./components/site-footer";
import AdSlot from "./components/ad-slot";
import HeroSlider from "./components/hero-slider";
import { heroSlides } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { cataloguePaymentEnvironment, productCheckoutConfigured } from "@/lib/cashfree";
import { asc,eq } from "drizzle-orm";

export const dynamic = "force-dynamic";
export default async function Home() {
  const [issues, storyBlocks, slides] = await Promise.all([homepageIssues(), homepageStoryBlocks(),getDatabase().select({id:heroSlides.id,title:heroSlides.title,description:heroSlides.description,linkText:heroSlides.linkText,href:heroSlides.href}).from(heroSlides).where(eq(heroSlides.active,true)).orderBy(asc(heroSlides.position),asc(heroSlides.createdAt))]);
  const checkoutEnabled = productCheckoutConfigured("issue");
  const sandbox = cataloguePaymentEnvironment() === "sandbox";
  const issueShelves = [
    { id: "issues", title: "নতুন সংখ্যা", items: issues.newest, showPublishedDate: true },
    { id: "bestsellers", title: "বেস্টসেলার ম্যাগাজিন", items: issues.bestsellers, showPublishedDate: false },
  ];
  return <>
    <SiteHeader />
    <main>
      {slides.length ? <HeroSlider slides={slides}/> : <section className="shell hero"><div><span className="eyebrow">বাংলার স্বাদের ডিজিটাল ঠিকানা</span><h1>প্রতিটি পাতায়<br/>ঘরের গন্ধ।</h1><p>রান্না, সংস্কৃতি আর মানুষের গল্পে সাজানো আমাদের ডিজিটাল ম্যাগাজিন। পড়ুন, আবিষ্কার করুন, নিজের করে নিন।</p><div className="hero-cta"><a className="btn dark" href="#issues">সংখ্যাগুলো দেখুন</a><Link className="btn light" href="/subscribe">সাবস্ক্রিপশন জানুন</Link></div></div><div className="hero-art"><div className="hero-stamp">পাতায় পাতায়<br/>বাংলার স্বাদ</div></div></section>}
      {issueShelves.filter(shelf => shelf.id === "issues" || shelf.items.length).map(shelf => (
        <section className="section shell" key={shelf.id} id={shelf.id} aria-labelledby={`${shelf.id}-heading`}>
          <div className="section-head">
            <h2 className="section-title" id={`${shelf.id}-heading`}>{shelf.title}</h2>
            <Link href="/magazines" className="text-link">সব সংখ্যা দেখুন →</Link>
          </div>
          {shelf.items.length ? (
            <div className="home-issue-grid">
              {shelf.items.map(issue => <IssueCard key={issue.id} issue={issue} checkoutEnabled={checkoutEnabled}
                sandbox={sandbox} showPublishedDate={shelf.showPublishedDate} />)}
            </div>
          ) : <p className="muted">নতুন সংখ্যা শীঘ্রই আসছে।</p>}
        </section>
      ))}
      <div className="shell"><AdSlot /></div>
      <section className="paper-band" id="about"><div className="shell feature-grid"><div><span className="eyebrow">আপনার পড়ার সঙ্গী</span><h2 className="section-title">একটি সাবস্ক্রিপশনে,<br/>অনেক গল্পের দরজা।</h2><p className="muted">নতুন সংখ্যা, পুরনো প্রিয় রেসিপি আর নির্বাচিত বিশেষ লেখা—সব এক জায়গায়।</p><Link className="btn dark" href="/subscribe">সাবস্ক্রিপশন দেখুন</Link></div><div className="feature-card"><h3>পড়া শুরু করুন নিজের মতো</h3><p>প্রতিটি সংখ্যার প্রথম কয়েকটি পাতা বিনামূল্যে দেখে নিন। ভালো লাগলে কিনুন, অথবা সাবস্ক্রিপশনে খুলে নিন পুরো সংগ্রহ।</p><div className="steps"><div className="step"><b>০১ · আবিষ্কার</b><span>পছন্দের সংখ্যা খুঁজুন</span></div><div className="step"><b>০২ · প্রিভিউ</b><span>পাতা উল্টে দেখে নিন</span></div><div className="step"><b>০৩ · উপভোগ</b><span>যেখানেই, যখনই</span></div></div></div></div></section>
      <div id="stories">
        {storyBlocks.map(block => (
          <section className={`section shell${block.featured ? " home-featured" : ""}`} key={block.key} aria-label={block.title}>
            <div className="section-head">
              <h2 className="section-title">{block.title}</h2>
              <Link href={block.href} className="text-link">সব লেখা →</Link>
            </div>
            {block.stories.length ? (
              <div className="blog-row">
                {block.stories.map(story => (
                  <article className="blog-card home-story-card" key={story.id}>
                    {story.image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- Articles can embed images from external hosts.
                      <img className="home-story-image" src={story.image.src} alt={story.image.alt} loading="lazy" />
                    ) : <div className="story-art home-story-image" aria-hidden="true">✿</div>}
                    <h3>{story.title}</h3><p>{story.excerpt}</p>
                    <Link className="text-link" href={`/stories/${story.slug}`}>লেখাটি পড়ুন →</Link>
                  </article>
                ))}
              </div>
            ) : <p className="muted">নতুন গল্প শীঘ্রই আসছে।</p>}
          </section>
        ))}
      </div>
      <section className="shell"><div className="newsletter"><div><h2>চিঠির বাক্সে থাকুক নতুন গল্প</h2><p>নতুন সংখ্যা আর রান্নার গল্পের খবর পৌঁছে যাবে আপনার ইমেলে।</p></div><span className="newsletter-note">নিউজলেটার শীঘ্রই আসছে</span></div></section>
    </main>
    <SiteFooter />
  </>;
}
