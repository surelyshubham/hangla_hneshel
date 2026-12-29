import { sql } from "drizzle-orm";

export function postPublicationLock(postId: string) {
  return sql`select pg_advisory_xact_lock(hashtextextended(${"hangla:post:" + postId}, 0))`;
}
