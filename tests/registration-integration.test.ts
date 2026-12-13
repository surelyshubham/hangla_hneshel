import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
test("registration verifies email before allowing a customer session",{skip:process.env.PAYMENT_INTEGRATION_TEST!=="1"},async()=>{
  process.env.ENABLE_CUSTOMER_REGISTRATION="true";process.env.BREVO_API_KEY="test-only";process.env.BREVO_SENDER_EMAIL="sender@example.invalid";process.env.BETTER_AUTH_URL="http://127.0.0.1:3006";
  const original=globalThis.fetch;let verificationUrl="";
  globalThis.fetch=async (_input,init)=>{const payload=JSON.parse(String(init?.body));verificationUrl=String(payload.textContent).match(/https?:\/\/\S+/)?.[0]??"";return new Response(JSON.stringify({messageId:"test"}),{status:201,headers:{"content-type":"application/json"}});};
  const {createAuth}=await import("../src/lib/auth"),{db}=await import("../src/db"),{authUser}=await import("../src/db/auth-schema"),{eq}=await import("drizzle-orm");assert.ok(db);
  const auth=createAuth(),email=`registration-${randomUUID()}@example.invalid`,password="temporary-test-password-123";
  const checkout = `/checkout/issue/${randomUUID()}`;
  const callbackURL = `/login?next=${encodeURIComponent(checkout)}`;
  try{
    const registration = { name: "Test customer", email, password, callbackURL, acceptedTerms: true };
    await auth.api.signUpEmail({ body: registration });
    const [created]=await db.select().from(authUser).where(eq(authUser.email,email));assert.ok(created);assert.equal(created.emailVerified,false);
    await assert.rejects(()=>auth.api.signInEmail({body:{email,password}}));
    assert.ok(verificationUrl);const token=new URL(verificationUrl).searchParams.get("token");assert.ok(token);
    assert.equal(new URL(verificationUrl).searchParams.get("callbackURL"), callbackURL);
    const verification = await auth.api.verifyEmail({ query: { token, callbackURL }, asResponse: true });
    assert.equal(verification.status, 302);
    assert.equal(verification.headers.get("location"), callbackURL);
    const session=await auth.api.signInEmail({body:{email,password}});assert.ok(session.token);
  }finally{globalThis.fetch=original;await db.delete(authUser).where(eq(authUser.email,email));}
});
