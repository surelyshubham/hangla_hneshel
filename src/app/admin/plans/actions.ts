"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { subscriptionPlans } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { parseRupees } from "@/lib/price-rules";
import { requireRole } from "@/lib/authorization";
import { validSubscriptionTerm } from "@/lib/subscription-rules";
import { isPopupId } from "@/lib/popup-rules";
export async function savePlan(_state:{message:string},form:FormData):Promise<{message:string}>{
  await requireRole(["administrator"]);
  const id = String(form.get("id") ?? "");
  const title = String(form.get("title") ?? "").trim();
  const months = Number(form.get("months"));
  const format = form.get("format");
  const price = parseRupees(String(form.get("price") ?? "").trim() || "0");
  const active = form.get("active") === "on";
  if ((id && !isPopupId(id)) || !title || title.length > 120 || !validSubscriptionTerm(format, months) || price === null) {
    return { message: "প্ল্যানের নাম, ধরন, মেয়াদ ও মূল্য যাচাই করুন।" };
  }
  if (active && price < 100) return { message: "প্ল্যান প্রকাশ করতে অন্তত ₹১ মূল্য নির্ধারণ করুন।" };
  try {
    const values = { title, format, durationMonths: months, priceInPaisa: price, active };
    if (id) {
      const [saved] = await getDatabase().update(subscriptionPlans).set(values).where(eq(subscriptionPlans.id, id)).returning({ id: subscriptionPlans.id });
      if (!saved) return { message: "প্ল্যানটি পাওয়া যায়নি।" };
    } else await getDatabase().insert(subscriptionPlans).values(values);
    revalidatePath("/admin/plans");
    revalidatePath("/subscribe");
    return { message: "প্ল্যান সংরক্ষিত হয়েছে।" };
  } catch { return { message: "প্ল্যান সংরক্ষণ করা যায়নি।" }; }
}
