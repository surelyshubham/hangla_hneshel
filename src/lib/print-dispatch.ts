import "server-only";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { paymentOrders, printDispatches } from "@/db/schema";
import { sendIssueReceiptEmail } from "@/lib/brevo";
import { getDatabase } from "@/lib/database";

export async function sendPrintDispatchNotice(id: string) {
  const db = getDatabase();
  const [dispatch] = await db.select({ notice: printDispatches, email: paymentOrders.guestEmail, mode: paymentOrders.environment })
    .from(printDispatches).innerJoin(paymentOrders, eq(printDispatches.orderId, paymentOrders.id))
    .where(and(eq(printDispatches.id, id), eq(paymentOrders.status, "paid"), eq(paymentOrders.kind, "print_plan"))).limit(1);
  if (!dispatch?.email || dispatch.notice.notifiedAt || !process.env.BETTER_AUTH_URL) return;
  const now = new Date();
  const [claimed] = await db.update(printDispatches).set({ lastAttemptAt: now }).where(and(eq(printDispatches.id, id),
    isNull(printDispatches.notifiedAt), or(isNull(printDispatches.lastAttemptAt), lt(printDispatches.lastAttemptAt, new Date(now.getTime() - 20_000)))))
    .returning({ id: printDispatches.id });
  if (!claimed) return;
  const sandbox = dispatch.mode === "sandbox";
  const text = [
    sandbox ? "এটি পরীক্ষামূলক পাঠানোর বিজ্ঞপ্তি। কোনো ছাপা কপি পাঠানো হয়নি।" : "আপনার ছাপা ম্যাগাজিন ডাকযোগে পাঠানো হয়েছে।",
    `সংখ্যা: ${dispatch.notice.issueTitle}`, `অর্ডার নম্বর: ${dispatch.notice.orderId}`,
    dispatch.notice.tracking ? `ট্র্যাকিং নম্বর: ${dispatch.notice.tracking}` : "",
    `সহায়তা: ${new URL("/contact", process.env.BETTER_AUTH_URL).href}`,
  ].filter(Boolean).join("\n");
  try {
    await sendIssueReceiptEmail(id, dispatch.email, sandbox ? "পরীক্ষামূলক ছাপা কপি পাঠানোর খবর" : "ছাপা কপি ডাকযোগে পাঠানো হয়েছে", text);
    await db.update(printDispatches).set({ notifiedAt: new Date() }).where(eq(printDispatches.id, id));
  } catch (error) { console.error("Print dispatch notification pending", error instanceof Error ? error.name : "unknown"); }
}
