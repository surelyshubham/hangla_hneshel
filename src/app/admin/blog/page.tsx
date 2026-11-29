import { desc } from "drizzle-orm";
import { blogPosts } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import ContentForm from "../content-form";

export const dynamic = "force-dynamic";
export default async function BlogAdmin() {
  const items = await getDatabase().select().from(blogPosts).orderBy(desc(blogPosts.createdAt));
  return <><div className="panel-head"><div><h2>ব্লগ লেখা</h2><span className="muted">নতুন লেখা তৈরি ও প্রকাশ করুন</span></div></div><div className="panel"><h2>লেখা যোগ করুন</h2><ContentForm type="blog" /></div><div className="panel"><h2>সকল লেখা</h2>{items.length ? <ul className="content-list">{items.map(item=><li key={item.id}><strong>{item.title}</strong><span>{item.status === "published" ? "প্রকাশিত" : "খসড়া"}</span></li>)}</ul> : <p className="muted">এখনো লেখা যোগ করা হয়নি।</p>}</div></>;
}
