import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac,randomUUID } from "node:crypto";

test("signed payment notifications verify amount, fulfill once and isolate users",{skip:process.env.PAYMENT_INTEGRATION_TEST!=="1"},async()=>{
  process.env.ENABLE_CASHFREE_CHECKOUT="true";process.env.CASHFREE_APP_ID="test-id";process.env.CASHFREE_SECRET_KEY="test-secret";process.env.CASHFREE_ENV="sandbox";process.env.BETTER_AUTH_URL="http://127.0.0.1:3006";
  process.env.BREVO_API_KEY = "test-only"; process.env.BREVO_SENDER_EMAIL = "sender@example.invalid"; process.env.ISSUE_RECEIPT_EMAIL_SANDBOX = "true";
  const {db}=await import("../src/db");assert.ok(db);
  const {authUser}=await import("../src/db/auth-schema");const {paymentOrders,subscriptionPlans,subscriptions,magazines,issues,issueEntitlements}=await import("../src/db/schema");const {eq}=await import("drizzle-orm");const {POST}=await import("../src/app/api/cashfree/webhook/route");
  const user=`payment-test-${randomUUID()}`,other=`payment-test-${randomUUID()}`,order=randomUUID(),external=`hh_${order}`,timestamp="1700000000",body=JSON.stringify({type:"PAYMENT_SUCCESS_WEBHOOK",data:{order:{order_id:external}}});
  const sign=createHmac("sha256","test-secret").update(timestamp+body).digest("base64");
  const originalFetch=globalThis.fetch;let amount=1,currentExternal=external;const magazineId=randomUUID(),issueId=randomUUID(),issueOrder=randomUUID();
  globalThis.fetch=async input=>String(input)==="https://api.brevo.com/v3/smtp/email"
    ? Response.json({ messageId: "test-receipt" }) : Response.json({order_id:currentExternal,order_status:"PAID",order_amount:amount,order_currency:"INR"});
  const request=(signature=sign)=>new Request("http://127.0.0.1:3006/api/cashfree/webhook",{method:"POST",headers:{"x-webhook-timestamp":timestamp,"x-webhook-signature":signature},body});
  try {
    await db.insert(authUser).values([{id:user,name:"Test",email:`${user}@example.invalid`,emailVerified:true},{id:other,name:"Other",email:`${other}@example.invalid`,emailVerified:true}]);
    const [plan]=await db.select().from(subscriptionPlans).limit(1);assert.ok(plan);
    await db.insert(paymentOrders).values({id:order,userId:user,kind:"plan",planId:plan.id,title:"Test",durationMonths:6,amountPaisa:60000});
    assert.equal((await POST(request("invalid"))).status,401);
    assert.equal((await POST(request())).status,409);
    assert.equal((await db.select().from(subscriptions).where(eq(subscriptions.userId,user))).length,0);
    amount=600;const responses=await Promise.all([POST(request()),POST(request())]);const statuses=responses.map(response=>response.status);
    assert.ok(statuses.includes(200));assert.ok(statuses.every(status=>status===200||status===503));
    assert.equal((await POST(request())).status,200);
    assert.equal((await db.select().from(subscriptions).where(eq(subscriptions.userId,user))).length,1);
    assert.equal((await db.select().from(subscriptions).where(eq(subscriptions.userId,other))).length,0);
    assert.equal((await db.select().from(paymentOrders).where(eq(paymentOrders.id,order)))[0].status,"paid");
    await db.insert(magazines).values({id:magazineId,title:"test",slug:`test-${magazineId}`,status:"published"});await db.insert(issues).values({id:issueId,magazineId,title:"test",slug:`test-${issueId}`,issueNumber:1,status:"published",pageCount:5});await db.insert(paymentOrders).values({id:issueOrder,userId:other,kind:"issue",issueId,title:"Test issue",amountPaisa:60000});
    currentExternal=`hh_${issueOrder}`;const issueBody=JSON.stringify({type:"PAYMENT_SUCCESS_WEBHOOK",data:{order:{order_id:currentExternal}}});const issueSign=createHmac("sha256","test-secret").update(timestamp+issueBody).digest("base64");const issueRequest=()=>new Request("http://127.0.0.1:3006/api/cashfree/webhook",{method:"POST",headers:{"x-webhook-timestamp":timestamp,"x-webhook-signature":issueSign},body:issueBody});
    assert.equal((await POST(issueRequest())).status,200);assert.equal((await POST(issueRequest())).status,200);assert.equal((await db.select().from(issueEntitlements).where(eq(issueEntitlements.userId,other))).length,1);assert.equal((await db.select().from(issueEntitlements).where(eq(issueEntitlements.userId,user))).length,0);
  } finally {globalThis.fetch=originalFetch;await db.delete(issueEntitlements).where(eq(issueEntitlements.userId,other));await db.delete(subscriptions).where(eq(subscriptions.userId,user));await db.delete(paymentOrders).where(eq(paymentOrders.id,order));await db.delete(paymentOrders).where(eq(paymentOrders.id,issueOrder));await db.delete(issues).where(eq(issues.id,issueId));await db.delete(magazines).where(eq(magazines.id,magazineId));await db.delete(authUser).where(eq(authUser.id,user));await db.delete(authUser).where(eq(authUser.id,other));}
});
