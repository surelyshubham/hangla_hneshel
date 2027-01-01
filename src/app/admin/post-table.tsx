import Link from "@/app/components/pending-link";
import { postStatusLabels, type AdminPost, type PostState } from "@/lib/admin-posts";
import { formatPostDate, formatPostTime } from "@/lib/editorial-dates";
import { storyPath } from "@/lib/story-paths";

const number = new Intl.NumberFormat("bn-IN");

export function PostStatusSummary({ totals, href }: {
  totals: Record<PostState, number>;
  href: (status: PostState) => string;
}) {
  const statuses: PostState[] = ["published", "scheduled", "planned", "draft", "archived"];
  return <nav className="stat-grid post-status-summary" aria-label="লেখার অবস্থা">
    {statuses.map(status => (
      <Link key={status} className="stat" href={href(status)}>
        <span>{postStatusLabels[status]}</span><strong>{number.format(totals[status])}</strong>
      </Link>
    ))}
  </nav>;
}

function PostDate({ post }: { post: AdminPost }) {
  if (post.status === "published" && post.publishedAt) {
    return <><small>প্রকাশিত হয়েছে</small><time dateTime={post.publishedAt.toISOString()}>{formatPostTime(post.publishedAt)}</time></>;
  }
  if (post.scheduledAt) {
    return <><small>নির্ধারিত প্রকাশ</small><time dateTime={post.scheduledAt.toISOString()}>{formatPostTime(post.scheduledAt)}</time></>;
  }
  if (post.status === "draft" && post.plannedOn) {
    return <><small>পরিকল্পিত প্রকাশ</small><time dateTime={post.plannedOn}>{formatPostDate(post.plannedOn)}</time></>;
  }
  return <><small>শেষ সম্পাদনা</small><time dateTime={post.updatedAt.toISOString()}>{formatPostDate(post.updatedAt)}</time></>;
}

export default function PostTable({ posts, canPublish, emptyMessage = "এখনো কোনো লেখা নেই।" }: {
  posts: AdminPost[];
  canPublish: boolean;
  emptyMessage?: string;
}) {
  if (!posts.length) return <p className="muted">{emptyMessage}</p>;
  return <div className="table-scroll">
    <table className="table post-table">
      <thead><tr><th scope="col">শিরোনাম</th><th scope="col">অবস্থা</th><th scope="col">তারিখ</th><th scope="col">বিভাগ</th><th scope="col">লেখক</th></tr></thead>
      <tbody>{posts.map(post => {
        const status = post.scheduledAt ? "scheduled" : post.status === "draft" && post.plannedOn ? "planned" : post.status;
        return <tr key={post.id}>
          <td>
            <strong>{post.title}</strong>
            <div className="post-row-actions">
              {(canPublish || (post.status === "draft" && !post.scheduledAt)) && <Link href={`/admin/blog?edit=${post.id}`}>সম্পাদনা</Link>}
              {post.status === "published" && <Link href={storyPath(post.slug, post.categorySlug)}>দেখুন ↗</Link>}
            </div>
          </td>
          <td><span className={`badge${status === "published" ? "" : " draft"}`}>{postStatusLabels[status]}</span></td>
          <td className="post-date"><PostDate post={post} /></td>
          <td>{post.category ?? "—"}</td>
          <td>{post.authorName}</td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}
