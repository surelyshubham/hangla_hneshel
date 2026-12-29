import { and, asc, ilike, inArray } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { blogPosts, categories } from "@/db/schema";
import { adminPostTotals, listAdminPosts, postDateFilter, postScope, postStateFilter, postStatusLabels, type PostFilter } from "@/lib/admin-posts";
import { requireRole } from "@/lib/authorization";
import { groupCategories } from "@/lib/categories";
import { getDatabase } from "@/lib/database";
import { editorialDateRange } from "@/lib/editorial-dates";
import PostTable, { PostStatusSummary } from "../post-table";

export const dynamic = "force-dynamic";
const number = new Intl.NumberFormat("bn-IN");
const pageSize = 20;

export default async function ContentDashboard({ searchParams }: {
  searchParams: Promise<{ status?: string; q?: string; category?: string; date?: string; month?: string; page?: string }>;
}) {
  const user = await requireRole(["administrator", "editor"]);
  const query = await searchParams;
  const status = typeof query.status === "string" && Object.hasOwn(postStatusLabels, query.status)
    ? query.status as PostFilter : "all";
  const title = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  const categoryList = await getDatabase().select().from(categories).orderBy(asc(categories.name));
  const category = categoryList.find(item => item.id === query.category);
  const dateRange = editorialDateRange(query.date, query.month);
  const groups = groupCategories(categoryList);
  const escapedTitle = title.replace(/[\\%_]/g, character => "\\" + character);
  const filters = and(
    postScope(user),
    title ? ilike(blogPosts.title, "%" + escapedTitle + "%") : undefined,
    category ? inArray(blogPosts.categoryId, [category.id, ...categoryList.filter(item => item.parentId === category.id).map(item => item.id)]) : undefined,
    postDateFilter(dateRange),
  );
  const totals = await adminPostTotals(filters);
  const matchCount = status === "all" ? Object.values(totals).reduce((sum, total) => sum + total, 0) : totals[status];
  const pageCount = Math.max(1, Math.ceil(matchCount / pageSize));
  const requestedPage = Number(query.page ?? 1);
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pageCount, Math.max(1, requestedPage)) : 1;
  const items = await listAdminPosts(and(filters, postStateFilter(status)), pageSize, (page - 1) * pageSize);

  function dashboardUrl(filter = status, pageNumber = 1) {
    const params = new URLSearchParams();
    if (filter !== "all") params.set("status", filter);
    if (title) params.set("q", title);
    if (category) params.set("category", category.id);
    if (dateRange?.date) params.set("date", dateRange.date);
    if (dateRange?.month) params.set("month", dateRange.month);
    if (pageNumber > 1) params.set("page", String(pageNumber));
    return params.size ? "/admin/content?" + params : "/admin/content";
  }

  return <>
    <div className="panel-head editorial-heading">
      <h2>কনটেন্ট ড্যাশবোর্ড</h2>
      <Link href="/admin/blog" className="btn dark">নতুন লেখা</Link>
    </div>
    <PostStatusSummary totals={totals} href={dashboardUrl} />
    <section className="panel" aria-labelledby="posts-list-title">
      <h2 id="posts-list-title">লেখার তালিকা</h2>
      <form action="/admin/content" className="report-filters post-filters">
        <label>শিরোনাম খুঁজুন<input name="q" type="search" maxLength={120} defaultValue={title} /></label>
        <label>অবস্থা<select name="status" defaultValue={status}>
          {Object.entries(postStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>বিভাগ<select name="category" defaultValue={category?.id ?? ""}>
          <option value="">সব বিভাগ</option>
          {groups.map(({ category: parent, children }) => children.length ? (
            <optgroup label={parent.name} key={parent.id}>
              <option value={parent.id}>{parent.name}</option>
              {children.map(child => <option key={child.id} value={child.id}>{child.name}</option>)}
            </optgroup>
          ) : <option value={parent.id} key={parent.id}>{parent.name}</option>)}
        </select></label>
        <label>তারিখ<input name="date" type="date" defaultValue={dateRange?.date} /></label>
        <label>মাস<input name="month" type="month" placeholder="YYYY-MM" defaultValue={dateRange?.month} /></label>
        <button className="btn light">দেখুন</button>
        {(status !== "all" || title || category || dateRange) && <Link href="/admin/content" className="btn light">সব লেখা দেখুন</Link>}
      </form>
      <PostTable posts={items} canPublish={user.role === "administrator"} emptyMessage="এই অনুসন্ধানে কোনো লেখা পাওয়া যায়নি।" />
      {pageCount > 1 && (
        <nav className="editorial-controls post-pagination" aria-label="লেখার পৃষ্ঠা">
          {page > 1 && <Link href={dashboardUrl(status, page - 1)}>← আগের পৃষ্ঠা</Link>}
          <span>{number.format(page)} / {number.format(pageCount)}</span>
          {page < pageCount && <Link href={dashboardUrl(status, page + 1)}>পরের পৃষ্ঠা →</Link>}
        </nav>
      )}
    </section>
  </>;
}
