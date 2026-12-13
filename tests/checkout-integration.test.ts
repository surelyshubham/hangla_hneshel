import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
test("checkout uses authenticated verified user and server price",{skip:process.env.PAYMENT_INTEGRATION_TEST!=="1"},async()=>{
  process.env.ENABLE_CASHFREE_CHECKOUT="true";process.env.CASHFREE_APP_ID="test-id";process.env.CASHFREE_SECRET_KEY="test-secret";process.env.CASHFREE_ENV="sandbox";process.env.BETTER_AUTH_URL="http://127.0.0.1:3006";
  const {createAuth}=await import("../src/lib/auth"),{db}=await import("../src/db"),{authUser}=await import("../src/db/auth-schema"),{paymentOrders,subscriptionPlans}=await import("../src/db/schema"),{eq}=await import("drizzle-orm"),{POST}=await import("../src/app/api/checkout/route");assert.ok(db);
  const auth=createAuth(true),email=`checkout-${randomUUID()}@example.invalid`,password="temporary-test-password-123",planId=randomUUID();let userId="";const calls: Record<string, unknown>[] = [];const original=globalThis.fetch;
  const originalTesters = process.env.POPUP_SANDBOX_TEST_EMAILS;
  const originalPlans = process.env.ENABLE_CASHFREE_SUBSCRIPTIONS;
  globalThis.fetch=async (_input,init)=>{calls.push(JSON.parse(String(init?.body)));return new Response(JSON.stringify({payment_session_id:"test-session"}),{status:200,headers:{"content-type":"application/json"}});};
  const body=JSON.stringify({kind:"plan",id:planId,phone:"9876543210",quotedPrice:60000,amount:1});
  try{
    const created=await auth.api.signUpEmail({body:{name:"Checkout Test",email,password}});userId=created.user.id;await db.update(authUser).set({emailVerified:true}).where(eq(authUser.id,userId));await db.insert(subscriptionPlans).values({id:planId,title:"Test plan",durationMonths:6,priceInPaisa:60000,active:true});
    const signIn=await auth.api.signInEmail({body:{email,password},asResponse:true});const cookie=signIn.headers.get("set-cookie")?.split(";")[0];assert.ok(cookie);
    const req=(origin:string,cookieValue?:string, payload=body)=>new Request("http://127.0.0.1:3006/api/checkout",{method:"POST",headers:{origin,"content-type":"application/json",...(cookieValue?{cookie:cookieValue}:{})},body:payload});
    assert.equal((await POST(req("http://evil.invalid",cookie))).status,403);assert.equal((await POST(req("http://127.0.0.1:3006"))).status,401);
    process.env.ENABLE_CASHFREE_SUBSCRIPTIONS = "false";
    assert.equal((await POST(req("http://127.0.0.1:3006",cookie))).status,503);
    process.env.ENABLE_CASHFREE_SUBSCRIPTIONS = "true";
    process.env.POPUP_SANDBOX_TEST_EMAILS = "other-tester@example.invalid";
    assert.equal((await POST(req("http://127.0.0.1:3006",cookie,body.replace("60000","20000")))).status,409);
    assert.equal(calls.length, 0);
    const response=await POST(req("http://127.0.0.1:3006",cookie));assert.equal(response.status,200);assert.equal(calls[0]?.order_amount,600);assert.equal(calls[0]?.order_currency,"INR");
    const orders=await db.select().from(paymentOrders).where(eq(paymentOrders.userId,userId));assert.equal(orders.length,1);assert.equal(orders[0].amountPaisa,60000);assert.equal(orders[0].status,"pending");
  }finally{
    globalThis.fetch=original;
    if (originalTesters === undefined) delete process.env.POPUP_SANDBOX_TEST_EMAILS;
    else process.env.POPUP_SANDBOX_TEST_EMAILS = originalTesters;
    if (originalPlans === undefined) delete process.env.ENABLE_CASHFREE_SUBSCRIPTIONS;
    else process.env.ENABLE_CASHFREE_SUBSCRIPTIONS = originalPlans;
    if(userId)await db.delete(paymentOrders).where(eq(paymentOrders.userId,userId));
    await db.delete(subscriptionPlans).where(eq(subscriptionPlans.id,planId));
    if(userId)await db.delete(authUser).where(eq(authUser.id,userId));
  }
});
