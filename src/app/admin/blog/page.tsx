import Link from "@/app/components/pending-link";
import { asc, desc } from "drizzle-orm";
import { blogPosts, categories } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import BlogEditor from "./blog-editor";
export const dynamic = "force-dynamic";
export default async function BlogAdmin({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const user = await requireRole(["administrator", "editor"]);
  const { edit } = await searchParams;
  const [items, categoryList] = await Promise.all([getDatabase().select().from(blogPosts).orderBy(desc(blogPosts.createdAt)), getDatabase().select().from(categories).orderBy(asc(categories.name))]);
  const selected = items.find(item=>item.id === edit && (user.role === "administrator" || (item.authorId === user.id && item.status === "draft")));
  return <><div className="panel-head"><div><h2>ব্লগ লেখা</h2><span className="muted">লিখুন, সম্পাদনা করুন ও প্রকাশ করুন</span></div></div><div className="panel"><h2>{selected ? "লেখা সম্পাদনা" : "লেখা যোগ করুন"}</h2>{selected && <Link href="/admin/blog">নতুন লেখা যোগ করুন</Link>}<BlogEditor key={selected?.id ?? "new"} post={selected} categories={categoryList} canPublish={user.role === "administrator"} /></div><div className="panel"><h2>সকল লেখা</h2>{items.length ? <ul className="content-list">{items.map(item=><li key={item.id}><strong>{item.title}</strong><span>{item.status === "published" ? "প্রকাশিত" : "খসড়া"} {user.role === "administrator" || (item.authorId === user.id && item.status === "draft") ? <Link href={`/admin/blog?edit=${item.id}`}>সম্পাদনা</Link> : null}</span></li>)}</ul> : <p className="muted">এখনো লেখা যোগ করা হয়নি।</p>}</div></>;
}
