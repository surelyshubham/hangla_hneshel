"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { paymentOrders, printDeliveries, printDispatches } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { isPopupId } from "@/lib/popup-rules";
import { sendPrintDispatchNotice } from "@/lib/print-dispatch";
import { readDeliveryAddress } from "@/lib/subscription-rules";

async function getPaidPrintOrder(id: string) {
  const [order] = await getDatabase().select({ orderId: printDeliveries.orderId }).from(printDeliveries)
    .innerJoin(paymentOrders, eq(paymentOrders.id, printDeliveries.orderId))
    .where(and(eq(printDeliveries.orderId, id), eq(paymentOrders.kind, "print_plan"), eq(paymentOrders.status, "paid"))).limit(1);
  return order;
}

export async function savePrintAddress(_state: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const id = String(form.get("orderId") ?? "");
  const address = readDeliveryAddress(Object.fromEntries(form));
  const phone = String(form.get("phone") ?? "").trim();
  if (!isPopupId(id) || !address || !/^\d{10}$/.test(phone)) return { message: "সঠিক ডাক ঠিকানা, পিন কোড ও ফোন নম্বর দিন।" };
  if (!await getPaidPrintOrder(id)) return { message: "অর্ডারটি পাওয়া যায়নি।" };
  await getDatabase().update(printDeliveries).set({ ...address, phone }).where(eq(printDeliveries.orderId, id));
  revalidatePath("/admin/print-subscriptions");
  return { message: "ডাক ঠিকানা সংরক্ষিত হয়েছে।" };
}

export async function recordPrintDispatch(_state: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const orderId = String(form.get("orderId") ?? "");
  const issueTitle = String(form.get("issueTitle") ?? "").trim();
  const tracking = String(form.get("tracking") ?? "").trim();
  if (!isPopupId(orderId) || !issueTitle || issueTitle.length > 160 || tracking.length > 100) return { message: "সংখ্যার নাম ও ট্র্যাকিং নম্বর যাচাই করুন।" };
  if (!await getPaidPrintOrder(orderId)) return { message: "অর্ডারটি পাওয়া যায়নি।" };
  const [dispatch] = await getDatabase().insert(printDispatches).values({ orderId, issueTitle, tracking })
    .onConflictDoNothing().returning({ id: printDispatches.id });
  if (!dispatch) return { message: "এই সংখ্যার পাঠানোর তথ্য আগেই যোগ করা হয়েছে।" };
  await sendPrintDispatchNotice(dispatch.id);
  revalidatePath("/admin/print-subscriptions");
  return { message: "পাঠানোর তথ্য সংরক্ষিত হয়েছে।" };
}

export async function retryPrintDispatchNotice(form: FormData) {
  await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  if (isPopupId(id)) await sendPrintDispatchNotice(id);
  revalidatePath("/admin/print-subscriptions");
}
