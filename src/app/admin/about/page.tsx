import Link from "@/app/components/pending-link";
import { getAboutPage } from "@/lib/about-page";
import { requireRole } from "@/lib/authorization";
import AboutForm from "./about-form";

export default async function AdminAboutPage() {
  await requireRole(["administrator"]);
  const content = await getAboutPage();

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>আমাদের কথা</h2>
        <Link className="text-link" href="/about">প্রকাশিত পৃষ্ঠা দেখুন ↗</Link>
      </div>
      <AboutForm content={content} />
    </section>
  );
}
