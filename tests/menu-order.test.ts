import { test } from "node:test";
import assert from "node:assert/strict";
import { flattenMenu, indentMenu, moveMenu, outdentMenu } from "../src/lib/menu-order";

const items = [
  { id:"a", parentId:null, position:0, label:"A", href:"/a" },
  { id:"b", parentId:null, position:1, label:"B", href:"/b" },
  { id:"c", parentId:"b", position:2, label:"C", href:"/c" },
  { id:"d", parentId:null, position:3, label:"D", href:"/d" },
];
const ids = (a:typeof items) => a.map(i=>i.id);
test("flatten groups children after their parent",()=>assert.deepEqual(ids(flattenMenu([items[2],items[3],items[0],items[1]])),["a","b","c","d"]));
test("moving a parent carries its submenu",()=>assert.deepEqual(ids(moveMenu(items,"b","d")),["a","d","b","c"]));
test("indent and promote change hierarchy while retaining order",()=>{const nested=indentMenu(items,"d");assert.equal(nested.find(i=>i.id==="d")?.parentId,"b");const raised=outdentMenu(nested,"c");assert.equal(raised.find(i=>i.id==="c")?.parentId,null);assert.deepEqual(ids(raised),["a","b","d","c"]);});
test("a parent with children cannot become a submenu",()=>assert.deepEqual(indentMenu(items,"b"),items));
test("moving a submenu to a main item promotes it without separating that item's children",()=>{
  const moved=moveMenu(items,"c","a");
  assert.deepEqual(ids(moved),["c","a","b","d"]);
  assert.equal(moved[0].parentId,null);
});
test("moving a main item onto a submenu joins that submenu",()=>{
  const moved=moveMenu(items,"d","c");
  assert.deepEqual(ids(moved),["a","b","d","c"]);
  assert.equal(moved.find(i=>i.id==="d")?.parentId,"b");
});
