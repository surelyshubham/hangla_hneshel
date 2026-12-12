import type { Metadata } from "next";
import AdSlot from "@/app/components/ad-slot";
import Link from "@/app/components/pending-link";
import { getAboutPage } from "@/lib/about-page";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { title, summary } = await getAboutPage();
  return { title: `${title} | হ্যাংলা হেঁশেল`, description: summary };
}

export default async function AboutPage() {
  const { title, summary, body } = await getAboutPage();

  return (
    <>
      <article className="information-copy">
        <h1 className="section-title">{title}</h1>
        <p className="article-excerpt">{summary}</p>
        <div className="about-body">
          {body.split(/\n(?:[^\S\n]*\n)+/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </div>
        <nav className="about-links" aria-label="আরও দেখুন">
          <Link href="/magazines">ম্যাগাজিন দেখুন →</Link>
          <Link href="/contact">যোগাযোগ করুন →</Link>
        </nav>
      </article>
      <AdSlot className="ad-spaced" />
    </>
  );
}
