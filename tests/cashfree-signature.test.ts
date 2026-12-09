import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyCashfreeSignature } from "../src/lib/cashfree-signature";
test("signature uses timestamp plus exact raw payload and rejects tampering",()=>{
  const secret="sandbox-secret",timestamp="1700000000",body='{"type":"PAYMENT_SUCCESS_WEBHOOK"}';
  const signature=createHmac("sha256",secret).update(timestamp+body).digest("base64");
  assert.equal(verifyCashfreeSignature(secret,timestamp,body,signature),true);
  assert.equal(verifyCashfreeSignature(secret,timestamp,body+" ",signature),false);
  assert.equal(verifyCashfreeSignature(secret,timestamp,body,"invalid"),false);
  assert.equal(verifyCashfreeSignature("",timestamp,body,signature),false);
});
