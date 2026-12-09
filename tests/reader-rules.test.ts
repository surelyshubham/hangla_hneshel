import { test } from "node:test";
import assert from "node:assert/strict";
import { canReadPage, validPdfHeader, validPageNumber } from "../src/lib/reader-rules";

test("premium previews do not expose pages after the allowed limit",()=>{
  assert.equal(canReadPage({status:"published", magazineStatus:"published", isPremium:true, previewPageCount:4, pageCount:10},4),true);
  assert.equal(canReadPage({status:"published", magazineStatus:"published", isPremium:true, previewPageCount:4, pageCount:10},5),false);
  assert.equal(canReadPage({status:"draft", magazineStatus:"published", isPremium:false, previewPageCount:4, pageCount:10},1),false);
  assert.equal(canReadPage({status:"published", magazineStatus:"draft", isPremium:false, previewPageCount:4, pageCount:10},1),false);
  assert.equal(canReadPage({status:"published", magazineStatus:"published", isPremium:false, previewPageCount:4, pageCount:10},10),true);
});
test("page numbers are positive integers within the issue",()=>{
  assert.equal(validPageNumber("4",4),true); for(const value of ["0","-1","1.5","5","01","1e0"]) assert.equal(validPageNumber(value,4),false);
});
test("uploaded data must have a PDF signature",()=>{
  assert.equal(validPdfHeader(Buffer.from("%PDF-1.7")),true); assert.equal(validPdfHeader(Buffer.from("not pdf")),false);
});
test("verified issue access unlocks premium pages without exposing drafts",()=>{
  const issue={status:"published",magazineStatus:"published",isPremium:true,previewPageCount:4,pageCount:10};
  assert.equal(canReadPage(issue,5,true),true);
  assert.equal(canReadPage(issue,5,false),false);
  assert.equal(canReadPage({...issue,status:"draft"},5,true),false);
  assert.equal(canReadPage(issue,11,true),false);
});
