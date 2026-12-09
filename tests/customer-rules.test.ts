import { test } from "node:test";
import assert from "node:assert/strict";
import { mayCreateSession } from "../src/lib/customer-rules";
test("only verified customers or linked staff can create sessions",()=>{
  assert.equal(mayCreateSession(false,false),false);
  assert.equal(mayCreateSession(true,false),true);
  assert.equal(mayCreateSession(false,true),true);
});
