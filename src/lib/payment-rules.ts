import { parseRupees } from "./price-rules";
export function paymentStatusLabel(status: string) {
  if (status === "paid") return "পরিশোধিত";
  if (status === "expired") return "সময় পেরিয়েছে";
  return "অপেক্ষমাণ";
}
export function matchesPaidOrder(expected:{id:string;amountPaisa:number},value:unknown):boolean{
  if(!value||typeof value!=="object")return false;
  const order=value as Record<string,unknown>;
  return order.order_id===expected.id && order.order_status==="PAID" && order.order_currency==="INR" && typeof order.order_amount==="number" && Number.isFinite(order.order_amount) && parseRupees(String(order.order_amount))===expected.amountPaisa;
}
export const productCheckoutMessage = {
  restricted: "পরীক্ষামূলক কেনাকাটা শুধু অনুমোদিত অ্যাকাউন্টের জন্য।",
  verify: "কেনাকাটা করতে আপনার ইমেল যাচাই করুন।",
  closed: "ক্রয় শীঘ্রই চালু হবে।",
};
