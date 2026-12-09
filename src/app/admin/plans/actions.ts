"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { subscriptionPlans } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { parseRupees } from "@/lib/price-rules";
import { requireRole } from "@/lib/authorization";
export async function savePlan(_state:{message:string},form:FormData):Promise<{message:string}>{
  await requireRole(["administrator"]);
  const id=String(form.get("id")??""),title=String(form.get("title")??"").trim(),months=Number(form.get("months")),price=parseRupees(String(form.get("price")??""));
  if((id&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))||!title||title.length>120||!Number.isInteger(months)||months<1||months>120||price===null||price<1)return {message:"সঠিক নাম, মেয়াদ ও মূল্য লিখুন।"};
  try {const values={title,durationMonths:months,priceInPaisa:price,active:form.get("active")==="on"};if(id)await getDatabase().update(subscriptionPlans).set(values).where(eq(subscriptionPlans.id,id));else await getDatabase().insert(subscriptionPlans).values(values);revalidatePath("/admin/plans");revalidatePath("/subscribe");return {message:"প্ল্যান সংরক্ষিত হয়েছে।"};}catch{return {message:"প্ল্যান সংরক্ষণ করা যায়নি।"};}
}
