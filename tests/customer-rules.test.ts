import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutReturnPath, mayCreateSession } from "../src/lib/customer-rules";
test("only verified customers or linked staff can create sessions",()=>{
  assert.equal(mayCreateSession(false,false),false);
  assert.equal(mayCreateSession(true,false),true);
  assert.equal(mayCreateSession(false,true),true);
});

test("accepts only known checkout paths as return destinations", () => {
  const path = "/checkout/issue/66999e96-e941-41fc-8879-18e419dfc7f3";
  assert.equal(checkoutReturnPath(path), path);
  for (const invalid of [`https://example.invalid${path}`, `/${path}`, `${path}?next=/account`, "/checkout/issue/not-an-id", [path]]) {
    assert.equal(checkoutReturnPath(invalid), undefined);
  }
});
