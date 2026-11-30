import Image from "next/image";
import Link from "@/app/components/pending-link";

export default function SiteLogo({ className = "brand-logo" }: { className?: string }) {
  return <Link className={className} href="/" aria-label="হ্যাংলা হেঁশেল — হোম"><Image src="/hangla-logo.jpg" alt="হ্যাংলা হেঁশেল" width={576} height={237} priority /></Link>;
}
