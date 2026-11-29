import { desc } from "drizzle-orm";
import { advertisements } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { AdList, AdUploadForm } from "./ad-manager";

export const dynamic = "force-dynamic";
export default async function AdsPage() {
  await requireRole(["administrator"]);
  const ads = await getDatabase().select({ id: advertisements.id, title: advertisements.title, destinationUrl: advertisements.destinationUrl, active: advertisements.active }).from(advertisements).orderBy(desc(advertisements.createdAt));
  return <><div className="panel-head"><div><h2>বিজ্ঞাপন</h2><span className="muted">একটি সক্রিয় ব্যানার সব বিজ্ঞাপনের স্থানে দেখানো হবে।</span></div></div><section className="panel"><h2>নতুন বিজ্ঞাপন যোগ করুন</h2><AdUploadForm /></section><section className="panel"><h2>বিজ্ঞাপনের তালিকা</h2><AdList ads={ads} /></section></>;
}
