import Link from "@/app/components/pending-link";
import { and, asc, eq, isNull } from "drizzle-orm";
import { blogPosts, categories } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import BlogEditor from "./blog-editor";

export const dynamic = "force-dynamic";

export default async function BlogAdmin({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const user = await requireRole(["administrator", "editor"]);
  const { edit } = await searchParams;
  const db = getDatabase();
  const canPublish = user.role === "administrator";
  const [categoryList, [selected]] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.name)),
    typeof edit === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(edit)
      ? db.select().from(blogPosts).where(and(
        eq(blogPosts.id, edit),
        canPublish ? undefined : and(eq(blogPosts.authorId, user.id), eq(blogPosts.status, "draft"), isNull(blogPosts.scheduledPublishAt)),
      )).limit(1)
      : [],
  ]);
  return <>
    <div className="panel-head editorial-heading">
      <h2>{selected ? "লেখা সম্পাদনা" : "নতুন লেখা"}</h2>
      <div className="editorial-controls">
        <Link href="/admin/content" className="btn light">সব লেখা</Link>
        {selected && <Link href="/admin/blog" className="btn dark">নতুন লেখা</Link>}
      </div>
    </div>
    <div className="panel">
      <BlogEditor key={selected?.id ?? "new"} post={selected} categories={categoryList} canPublish={canPublish} />
    </div>
  </>;
}
