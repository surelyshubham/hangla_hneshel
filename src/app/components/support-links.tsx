import Link from "@/app/components/pending-link";

const links = [
  { href: "/contact", label: "যোগাযোগ" },
  { href: "/terms-and-conditions", label: "শর্তাবলি" },
  { href: "/privacy-policy", label: "গোপনীয়তা নীতি" },
  { href: "/refund-and-cancellation", label: "ফেরত ও বাতিল নীতি" },
  { href: "/shipping-and-delivery", label: "ডিজিটাল ডেলিভারি নীতি" },
];

export default function SupportLinks({ label }: { label: string }) {
  return (
    <nav className="support-links" aria-label={label}>
      {links.map(({ href, label }) => <Link key={href} href={href}>{label}</Link>)}
    </nav>
  );
}
