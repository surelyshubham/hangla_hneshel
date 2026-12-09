import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRupees } from "../src/lib/price-rules";
test("prices accept INR decimals without floating point rounding",()=>{
  assert.equal(parseRupees("123.45"),12345);
  assert.equal(parseRupees("0.01"),1);
  assert.equal(parseRupees("99"),9900);
  for(const value of ["", "-1", "1.234", "1e2", "100000000"]) assert.equal(parseRupees(value),null);
});
