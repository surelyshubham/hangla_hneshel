import { test } from "node:test";
import assert from "node:assert/strict";
import { matchesPaidOrder } from "../src/lib/payment-rules";
test("only a matching paid INR order can grant access",()=>{
  const expected={id:"ord_123",amountPaisa:60000};
  const paid={order_id:"ord_123",order_status:"PAID",order_amount:600,order_currency:"INR"};
  assert.equal(matchesPaidOrder(expected,paid),true);
  for(const changed of [{order_status:"ACTIVE"},{order_currency:"USD"},{order_amount:6},{order_id:"other"}]) assert.equal(matchesPaidOrder(expected,{...paid,...changed}),false);
  assert.equal(matchesPaidOrder(expected,{...paid,order_amount:600.001}),false);
  assert.equal(matchesPaidOrder(expected,null),false);
});
