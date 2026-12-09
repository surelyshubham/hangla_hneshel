import { parseRupees } from "./price-rules";
export function matchesPaidOrder(expected:{id:string;amountPaisa:number},value:unknown):boolean{
  if(!value||typeof value!=="object")return false;
  const order=value as Record<string,unknown>;
  return order.order_id===expected.id && order.order_status==="PAID" && order.order_currency==="INR" && typeof order.order_amount==="number" && Number.isFinite(order.order_amount) && parseRupees(String(order.order_amount))===expected.amountPaisa;
}
