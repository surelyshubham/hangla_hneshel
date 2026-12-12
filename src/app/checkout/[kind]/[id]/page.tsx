import { and,eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound,redirect } from "next/navigation";
import Link from "@/app/components/pending-link";
import PublicHeader from "@/app/components/public-header";
import SupportLinks from "@/app/components/support-links";
import { auth } from "@/lib/auth";
import { cashfreeConfigured } from "@/lib/cashfree";
import { getDatabase } from "@/lib/database";
import { issues,magazines,subscriptionPlans } from "@/db/schema";
import CheckoutForm from "./checkout-form";
export const dynamic="force-dynamic";
export default async function Checkout({params}:{params:Promise<{kind:string;id:string}>}){
  const {kind,id}=await params;if(!["issue","plan"].includes(kind)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))notFound();
  const db=getDatabase();let title:string,price:number;
  if(kind==="issue"){const [item]=await db.select({title:issues.title,price:issues.priceInPaisa}).from(issues).innerJoin(magazines,eq(issues.magazineId,magazines.id)).where(and(eq(issues.id,id),eq(issues.status,"published"),eq(magazines.status,"published"),eq(issues.isPremium,true))).limit(1);if(!item||item.price<1)notFound();title=item.title;price=item.price;}
  else{const [item]=await db.select().from(subscriptionPlans).where(and(eq(subscriptionPlans.id,id),eq(subscriptionPlans.active,true))).limit(1);if(!item)notFound();title=item.title;price=item.priceInPaisa;}
  const session=await auth.api.getSession({headers:await headers()});if(!session)redirect(`/login?next=${encodeURIComponent(`/checkout/${kind}/${id}`)}`);
  return (
    <>
      <PublicHeader />
      <main className="shell section">
        <Link href="/magazines" className="text-link">← ম্যাগাজিনে ফিরুন</Link>
        <h1>অর্ডার নিশ্চিত করুন</h1>
        <p>{title} · {new Intl.NumberFormat("bn-IN", { style: "currency", currency: "INR" }).format(price / 100)}</p>
        <div className="checkout-policies">
          <p>পেমেন্ট নিশ্চিত হলে আপনার অ্যাকাউন্টে পড়ার সুযোগ চালু হবে।</p>
          <SupportLinks label="ক্রয়ের শর্ত ও সহায়তা" />
        </div>
        {cashfreeConfigured() && session.user.emailVerified
          ? <CheckoutForm kind={kind} id={id} />
          : <p>পেমেন্ট সুবিধা এখনো চালু হয়নি।</p>}
      </main>
    </>
  );
}
