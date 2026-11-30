import { desc } from "drizzle-orm";
import { magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import ContentForm from "../content-form";
import { requireRole } from "@/lib/authorization";
import MagazineStatusForm from "./magazine-status-form";

export const dynamic = "force-dynamic";
export default async function MagazinesAdmin() {
  await requireRole(["administrator"]);
  const items = await getDatabase().select().from(magazines).orderBy(desc(magazines.createdAt));
  return <><div className="panel-head"><div><h2>ম্যাগাজিন</h2><span className="muted">নতুন ম্যাগাজিন তৈরি ও প্রকাশ করুন</span></div></div><div className="panel"><h2>ম্যাগাজিন যোগ করুন</h2><ContentForm type="magazine" /></div><div className="panel"><h2>আপনার ম্যাগাজিন</h2>{items.length ? <ul className="content-list">{items.map(item=><li key={item.id}><div><strong>{item.title}</strong><div className="muted">{item.status === "published" ? "প্রকাশিত" : "খসড়া"}</div></div><MagazineStatusForm id={item.id} status={item.status}/></li>)}</ul> : <p className="muted">এখনো ম্যাগাজিন যোগ করা হয়নি।</p>}</div></>;
}
