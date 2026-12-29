import { and, count, desc, eq, gte, isNotNull, lt, or, sql } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { blogPosts, categories, users } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { editorialDateKey, editorialDateLabel, editorialMonth } from "@/lib/editorial-calendar";

export const dynamic = "force-dynamic";
const number = new Intl.NumberFormat("bn-IN");
const weekdays = ["সোম", "মঙ্গল", "বুধ", "বৃহস্পতি", "শুক্র", "শনি", "রবি"];
const pageSize = 20;
const labels = { all: "সব লেখা", draft: "খসড়া", planned: "পরিকল্পিত", published: "প্রকাশিত", archived: "আর্কাইভ" };

export default async function ContentDashboard({ searchParams }: {
  searchParams: Promise<{ month?: string; status?: string; page?: string }>;
}) {
  const user = await requireRole(["administrator", "editor"]);
  const db = getDatabase();
  const query = await searchParams;
  const calendar = editorialMonth(query.month);
  const status = query.status === "draft" || query.status === "planned" || query.status === "published" || query.status === "archived"
    ? query.status : "all";
  const { firstDate, nextDate } = calendar;
  const firstInstant = new Date(`${firstDate}T00:00:00+05:30`);
  const nextInstant = new Date(`${nextDate}T00:00:00+05:30`);
  const scope = user.role === "editor" ? eq(blogPosts.authorId, user.id) : undefined;
  const planned = and(eq(blogPosts.status, "draft"), isNotNull(blogPosts.plannedPublishOn));
  const tableFilter = and(scope, status === "planned" ? planned : status === "all" ? undefined : eq(blogPosts.status, status));
  const [totals, filteredCount, events] = await Promise.all([
    db.select({
      drafts: sql<number>`count(*) filter (where ${blogPosts.status} = 'draft')`.mapWith(Number),
      planned: sql<number>`count(*) filter (where ${blogPosts.status} = 'draft' and ${blogPosts.plannedPublishOn} is not null)`.mapWith(Number),
      published: sql<number>`count(*) filter (where ${blogPosts.status} = 'published')`.mapWith(Number),
    }).from(blogPosts).where(scope),
    db.select({ total: count() }).from(blogPosts).where(tableFilter),
    db.select({
      id: blogPosts.id, title: blogPosts.title, slug: blogPosts.slug, status: blogPosts.status,
      plannedOn: blogPosts.plannedPublishOn, publishedAt: blogPosts.publishedAt,
    }).from(blogPosts).where(and(scope, or(
      and(eq(blogPosts.status, "draft"), gte(blogPosts.plannedPublishOn, firstDate), lt(blogPosts.plannedPublishOn, nextDate)),
      and(eq(blogPosts.status, "published"), gte(blogPosts.publishedAt, firstInstant), lt(blogPosts.publishedAt, nextInstant)),
    ))).orderBy(blogPosts.title),
  ]);
  const pageCount = Math.max(1, Math.ceil(filteredCount[0].total / pageSize));
  const requestedPage = Number(query.page ?? 1);
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pageCount, Math.max(1, requestedPage)) : 1;
  const items = await db.select({
    id: blogPosts.id, title: blogPosts.title, slug: blogPosts.slug, status: blogPosts.status, plannedOn: blogPosts.plannedPublishOn,
    publishedAt: blogPosts.publishedAt, category: categories.name, authorName: users.displayName,
  }).from(blogPosts).leftJoin(categories, eq(categories.id, blogPosts.categoryId))
    .innerJoin(users, eq(users.id, blogPosts.authorId)).where(tableFilter)
    .orderBy(desc(blogPosts.updatedAt), desc(blogPosts.id)).limit(pageSize).offset((page - 1) * pageSize);
  const eventsByDay = new Map<string, typeof events>();
  for (const event of events) {
    const day = event.status === "published" && event.publishedAt ? editorialDateKey(event.publishedAt) : event.plannedOn;
    if (day) eventsByDay.set(day, [...(eventsByDay.get(day) ?? []), event]);
  }

  function dashboardUrl(month = calendar.month, filter = status, pageNumber = 1) {
    return `/admin/content?${new URLSearchParams({ month, status: filter, page: String(pageNumber) })}`;
  }

  return (
    <>
      <div className="panel-head editorial-heading">
        <h2>কনটেন্ট ড্যাশবোর্ড</h2>
        <Link href="/admin/blog" className="btn dark">নতুন লেখা</Link>
      </div>
      <div className="stat-grid" aria-label="লেখার অবস্থা">
        <Link className="stat" href={dashboardUrl(calendar.month, "draft")}><span>খসড়া</span><strong>{number.format(totals[0].drafts)}</strong></Link>
        <Link className="stat" href={dashboardUrl(calendar.month, "planned")}><span>পরিকল্পিত</span><strong>{number.format(totals[0].planned)}</strong></Link>
        <Link className="stat" href={dashboardUrl(calendar.month, "published")}><span>প্রকাশিত</span><strong>{number.format(totals[0].published)}</strong></Link>
      </div>
      <section className="panel" aria-labelledby="editorial-calendar-title">
        <div className="panel-head editorial-heading">
          <div>
            <h2 id="editorial-calendar-title">কনটেন্ট ক্যালেন্ডার</h2>
            <p className="muted">{calendar.label} · ভারতীয় সময়</p>
          </div>
          <nav className="editorial-controls" aria-label="ক্যালেন্ডারের মাস">
            <Link className="btn light" href={dashboardUrl(calendar.previousMonth)} aria-label="আগের মাস">←</Link>
            <Link className="btn light" href={dashboardUrl(editorialMonth().month)}>এই মাস</Link>
            <Link className="btn light" href={dashboardUrl(calendar.nextMonth)} aria-label="পরের মাস">→</Link>
          </nav>
        </div>
        <div className="editorial-weekdays" aria-hidden="true">{weekdays.map(day => <span key={day}>{day}</span>)}</div>
        <ol className="editorial-calendar">
          {Array.from({ length: calendar.leadingDays }, (_, index) => (
            <li className="editorial-padding" aria-hidden="true" key={`padding-${index}`} />
          ))}
          {calendar.days.map(day => {
            const stories = eventsByDay.get(day.date) ?? [];
            return <li className={stories.length ? "editorial-day has-stories" : "editorial-day"} key={day.date}>
              <time dateTime={day.date} aria-label={editorialDateLabel(day.date)}>
                <span className="editorial-day-number">{number.format(day.number)}</span>
                <span className="editorial-agenda-date">{editorialDateLabel(day.date)}</span>
              </time>
              {stories.map(story => (
                <Link className={`editorial-event ${story.status === "published" ? "published" : "planned"}`} key={story.id}
                  href={user.role === "editor" && story.status === "published" ? `/stories/${story.slug}` : `/admin/blog?edit=${story.id}`}>
                  <small>{story.status === "published" ? labels.published : labels.planned}</small>{story.title}
                </Link>
              ))}
            </li>;
          })}
        </ol>
        {!events.length && <p className="muted">এই মাসে পরিকল্পিত বা প্রকাশিত লেখা নেই।</p>}
      </section>
      <section className="panel">
        <h2>লেখার তালিকা</h2>
        <form className="report-filters">
          <input type="hidden" name="month" value={calendar.month} />
          <label>অবস্থা<select name="status" defaultValue={status}>
            {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <button className="btn light">দেখুন</button>
        </form>
        {items.length ? (
          <div className="table-scroll">
            <table className="table">
              <thead><tr><th>শিরোনাম</th><th>বিভাগ</th><th>লেখক</th><th>অবস্থা</th><th>পরিকল্পিত</th><th>প্রকাশের তারিখ</th><th>করণীয়</th></tr></thead>
              <tbody>{items.map(item => (
                <tr key={item.id}>
                  <td>{item.title}</td><td>{item.category ?? "—"}</td><td>{item.authorName}</td>
                  <td><span className={`badge ${item.status === "published" ? "" : "draft"}`}>
                    {item.status === "draft" && item.plannedOn ? labels.planned : labels[item.status]}
                  </span></td>
                  <td>{editorialDateLabel(item.plannedOn)}</td>
                  <td>{editorialDateLabel(item.publishedAt ? editorialDateKey(item.publishedAt) : null)}</td>
                  <td className="editorial-controls">
                    {(user.role === "administrator" || item.status === "draft") &&
                      <Link href={`/admin/blog?edit=${item.id}`} className="text-link">সম্পাদনা</Link>}
                    {item.status === "published" && <Link href={`/stories/${item.slug}`}>দেখুন ↗</Link>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="muted">এই অবস্থায় কোনো লেখা নেই।</p>}
        {pageCount > 1 && (
          <nav className="editorial-controls" aria-label="লেখার পৃষ্ঠা">
            {page > 1 && <Link href={dashboardUrl(calendar.month, status, page - 1)}>← আগের পৃষ্ঠা</Link>}
            <span>{number.format(page)} / {number.format(pageCount)}</span>
            {page < pageCount && <Link href={dashboardUrl(calendar.month, status, page + 1)}>পরের পৃষ্ঠা →</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
