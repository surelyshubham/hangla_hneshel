import SiteLogo from "@/app/components/site-logo";
import Link from "@/app/components/pending-link";

export default function NotFound() {
  return <><header className="simple-brand-header"><div className="shell"><SiteLogo /></div></header><main className="shell section"><h1 className="section-title">পৃষ্ঠাটি পাওয়া যায়নি</h1><p>এই পৃষ্ঠাটি হয়তো সরানো হয়েছে বা আর পাওয়া যাচ্ছে না।</p><Link className="text-link" href="/">← হোমে ফিরুন</Link></main></>;
}
