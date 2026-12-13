import { paymentStatusLabel } from "@/lib/payment-rules";
import { desc,eq } from "drizzle-orm";
import { paymentOrders } from "@/db/schema";
import { authUser } from "@/db/auth-schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
export const dynamic="force-dynamic";
export default async function Payments(){await requireRole(["administrator"]);const orders=await getDatabase().select({id:paymentOrders.id,title:paymentOrders.title,amount:paymentOrders.amountPaisa,status:paymentOrders.status,created:paymentOrders.createdAt,email:authUser.email,guestEmail:paymentOrders.guestEmail}).from(paymentOrders).leftJoin(authUser,eq(paymentOrders.userId,authUser.id)).orderBy(desc(paymentOrders.createdAt)).limit(100);return <><h2>পেমেন্ট</h2><p>সর্বশেষ ১০০টি অর্ডার। অপেক্ষমাণ অর্ডারের জন্য পেমেন্ট প্রদানকারীর তথ্য যাচাই করুন।</p><div className="panel">{orders.length?<ul className="content-list">{orders.map(order=><li key={order.id}><div><strong>{order.title}</strong><div>{order.email ?? order.guestEmail} · {new Intl.NumberFormat("bn-IN",{style:"currency",currency:"INR"}).format(order.amount/100)} · {paymentStatusLabel(order.status)}</div><small>{order.id} · {new Intl.DateTimeFormat("bn-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"}).format(order.created)}</small></div></li>)}</ul>:<p>এখনো কোনো অর্ডার নেই।</p>}</div></>;}
