import { sleep } from "workflow";
import { publishScheduledPost } from "./publish-post-step";

export async function publishPostAt(postId: string, scheduledAt: string) {
  "use workflow";
  const due = new Date(scheduledAt);
  if (due.getTime() > Date.now()) await sleep(due);
  return await publishScheduledPost(postId, scheduledAt);
}
