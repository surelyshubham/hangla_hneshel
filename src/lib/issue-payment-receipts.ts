import "server-only";
import { and, eq, isNull, lt, or } from "drizzle-orm";
import { issuePaymentReceipts, paymentOrders, subscriptions } from "@/db/schema";
import { sendIssueReceiptEmail } from "@/lib/brevo";
import { getDatabase } from "@/lib/database";

export async function dispatchIssuePaymentReceipt(orderId: string) {
  const db = getDatabase();
  const [record] = await db.select({ receipt: issuePaymentReceipts, order: paymentOrders, membership: subscriptions }).from(issuePaymentReceipts)
    .innerJoin(paymentOrders, eq(issuePaymentReceipts.orderId, paymentOrders.id))
    .leftJoin(subscriptions, eq(subscriptions.sourceOrderId, paymentOrders.id)).where(eq(issuePaymentReceipts.orderId, orderId));
  if (!record || record.receipt.acceptedAt) return true;
  const { receipt, order, membership } = record;
  if (!order.paidAt || order.status !== "paid" || !process.env.BETTER_AUTH_URL) return false;

  const now = new Date();
  const [claimed] = await db.update(issuePaymentReceipts).set({ lastAttemptAt: now }).where(and(
    eq(issuePaymentReceipts.orderId, orderId), isNull(issuePaymentReceipts.acceptedAt),
    or(isNull(issuePaymentReceipts.lastAttemptAt), lt(issuePaymentReceipts.lastAttemptAt, new Date(now.getTime() - 20_000))),
  )).returning({ orderId: issuePaymentReceipts.orderId });
  if (!claimed) return false;

  const seller = process.env.MERCHANT_LEGAL_NAME?.trim() || "হ্যাংলা হেঁশেল";
  const subject = receipt.sandbox ? "পরীক্ষামূলক ম্যাগাজিন পেমেন্টের রসিদ" : "ম্যাগাজিন পেমেন্টের রসিদ";
  const amount = new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" }).format(order.amountPaisa / 100);
  const formatDate = new Intl.DateTimeFormat("bn-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" });
  const date = formatDate.format(order.paidAt);
  const library = new URL("/account/library", process.env.BETTER_AUTH_URL);
  const login = new URL("/login", library.origin);
  login.searchParams.set("next", library.pathname);
  const register = new URL("/register", library.origin);
  register.searchParams.set("next", library.pathname);
  const contact = new URL("/contact", library.origin);
  const print = order.kind === "print_plan";
  const taxes = print ? " · জিএসটি ও ডাক খরচসহ" : order.kind === "plan" ? " · জিএসটি সহ" : "";
  const text = [
    receipt.sandbox ? "আপনার পরীক্ষামূলক পেমেন্ট সফল হয়েছে। বাস্তবে কোনো টাকা কাটা হয়নি।" : "আপনার ম্যাগাজিন পেমেন্ট সফল হয়েছে।",
    "", receipt.sandbox ? "পরীক্ষামূলক ইনভয়েস" : "পেমেন্টের বিবরণ", seller, process.env.MERCHANT_BUSINESS_ADDRESS?.trim(),
    `অর্ডার নম্বর: ${orderId}`, `তারিখ: ${date}`, `ইমেল: ${receipt.recipient}`,
    `পণ্য: ${order.title}`, "পরিমাণ: ১", `মোট পরিশোধিত: ${amount} (INR)${taxes}`,
    order.durationMonths ? `মেয়াদ: ${new Intl.NumberFormat("bn-IN").format(order.durationMonths)} মাস` : undefined,
    membership ? `অনলাইন সদস্যপদ: ${formatDate.format(membership.startsAt)} থেকে ${formatDate.format(membership.endsAt)}` : undefined,
    "", print ? "আপনার দেওয়া ঠিকানায় ডাকযোগে ছাপা কপি পাঠানো হবে। পাঠানোর খবর এই ইমেলে পাবেন।"
      : order.kind === "plan" ? `সদস্যপদের সংখ্যাগুলো আমার সংগ্রহে পড়ুন। ${login.href}`
        : `এই ইমেল ঠিকানা দিয়ে লগইন করে আমার সংগ্রহ থেকে সংখ্যাটি পড়ুন। ${login.href}`,
    receipt.guest && !print ? `অ্যাকাউন্ট না থাকলে এই ইমেল ঠিকানা দিয়ে নিবন্ধন করুন এবং ইমেল যাচাই করুন। ${register.href}` : undefined,
    `সহায়তা: ${contact.href}`,
  ].filter(line => line !== undefined).join("\n");

  try {
    const providerId = await sendIssueReceiptEmail(orderId, receipt.recipient, subject, text);
    await db.update(issuePaymentReceipts).set({ providerId, acceptedAt: new Date() }).where(eq(issuePaymentReceipts.orderId, orderId));
    return true;
  } catch (error) {
    console.error("Issue receipt email pending", error instanceof Error ? error.name : "unknown");
    return false;
  }
}
