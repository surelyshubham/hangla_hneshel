import Link from "@/app/components/pending-link";
import { count, eq } from "drizzle-orm";
import { blogPosts, magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export default async function AdminHome() {
  const user = await requireRole(["administrator", "editor"]);
  if (user.role === "editor") redirect("/admin/blog");
  const db = getDatabase();
  const [magazineCount, storyCount, draftCount] = await Promise.all([
    db.select({ value: count() }).from(magazines).where(eq(magazines.status, "published")),
    db.select({ value: count() }).from(blogPosts).where(eq(blogPosts.status, "published")),
    db.select({ value: count() }).from(blogPosts).where(eq(blogPosts.status, "draft")),
  ]);
  const format = new Intl.NumberFormat("bn-BD");
  return <><div className="stat-grid"><div className="stat"><span>প্রকাশিত ম্যাগাজিন</span><strong>{format.format(magazineCount[0].value)}</strong></div><div className="stat"><span>প্রকাশিত লেখা</span><strong>{format.format(storyCount[0].value)}</strong></div><div className="stat"><span>ব্লগের খসড়া</span><strong>{format.format(draftCount[0].value)}</strong></div></div><div className="panel"><div className="panel-head"><h2>কাজ শুরু করুন</h2><span className="muted">স্থানীয় পরীক্ষা</span></div><div className="admin-grid"><Link className="admin-link" href="/admin/magazines"><b>ম্যাগাজিন তৈরি করুন</b><span>নাম ও বিবরণ যোগ করুন</span></Link><Link className="admin-link" href="/admin/issues"><b>ম্যাগাজিনের সংখ্যা</b><span>PDF আপলোড ও সংখ্যা পরিচালনা করুন</span></Link><Link className="admin-link" href="/admin/blog"><b>ব্লগ লেখা শুরু করুন</b><span>খসড়া সংরক্ষণ করুন বা প্রকাশ করুন</span></Link></div></div></>;
}
