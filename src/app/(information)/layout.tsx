import Link from "@/app/components/pending-link";
import SiteFooter from "@/app/components/site-footer";
import SiteLogo from "@/app/components/site-logo";

export default function InformationLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="simple-brand-header">
        <div className="shell information-header">
          <SiteLogo />
          <Link className="text-link" href="/">← হোমে ফিরুন</Link>
        </div>
      </header>
      <main className="shell section information-page">{children}</main>
      <SiteFooter />
    </>
  );
}
