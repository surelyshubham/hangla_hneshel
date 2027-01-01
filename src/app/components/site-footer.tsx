import { connection } from "next/server";
import Link from "@/app/components/pending-link";
import SiteLogo from "@/app/components/site-logo";
import SupportLinks from "@/app/components/support-links";
import { merchantLegalName } from "@/lib/merchant-details";

const copyrightYear = new Intl.DateTimeFormat("bn-IN", {
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

export default async function SiteFooter() {
  // Read the year at request time so policy pages update without a new build.
  await connection();
  return (
    <footer className="footer">
      <div className="shell footer-row">
        <div>
          <SiteLogo className="brand-logo footer-logo" />
          <div>বাংলার স্বাদ, গল্প আর স্মৃতির ঠিকানা।</div>
        </div>
        <div className="footer-navigation">
          <nav className="footer-links" aria-label="হ্যাংলা হেঁশেল">
            <Link href="/about">আমাদের কথা</Link>
            <Link href="/stories">গল্প</Link>
            <Link href="/magazines">ম্যাগাজিন</Link>
          </nav>
          <SupportLinks label="সহায়তা ও নীতিমালা" />
        </div>
        <span>© {copyrightYear.format(new Date())} {merchantLegalName}</span>
      </div>
    </footer>
  );
}
