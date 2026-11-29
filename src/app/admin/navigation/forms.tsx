"use client";
import { useActionState, useId } from "react";
import { saveCategory, deleteCategory, saveMenu, deleteMenu } from "./actions";
type Category = { id:string; name:string; slug:string };
type Item = { id:string; label:string; href:string; parentId:string|null; position:number };
function Result({message,success}:{message:string;success?:boolean}) {return message ? <p role="status" className={success ? "form-success":"form-error"}>{message}</p> : null;}
export function CategoryForm({item}:{item?:Category}) {
  const [state,action,pending]=useActionState(saveCategory,{message:""});
  const [deleted,remove,removing]=useActionState(deleteCategory,{message:""});
  return <div className="nav-manager-card"><form action={action} className="content-form" aria-label={item ? `বিভাগ সম্পাদনা ${item.name}` : "নতুন বিভাগ"}>{item && <input type="hidden" name="id" value={item.id}/>}<label>বিভাগের নাম<input name="name" required maxLength={120} defaultValue={item?.name}/></label><label>ইংরেজি URL স্লাগ<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={200} defaultValue={item?.slug} placeholder="recipes"/></label><button className="btn dark" disabled={pending}>বিভাগ সংরক্ষণ</button><Result {...state}/></form>{item && <form action={remove} onSubmit={e=>{if(!window.confirm("বিভাগ মুছবেন? লেখাগুলো থাকবে, তবে এই বিভাগ থেকে সরবে।")) e.preventDefault();}}><input type="hidden" name="id" value={item.id}/><button className="btn light" disabled={removing}>বিভাগ মুছুন</button><Result {...deleted}/></form>}</div>;
}
export function MenuForm({item,parents,categories}:{item?:Item;parents:Item[];categories:Category[]}) {
  const [state,action,pending]=useActionState(saveMenu,{message:""});
  const [deleted,remove,removing]=useActionState(deleteMenu,{message:""});
  const listId=useId();
  return <div className="nav-manager-card"><form action={action} className="content-form" aria-label={item ? `মেনু সম্পাদনা ${item.label}` : "নতুন মেনু"}>{item && <input type="hidden" name="id" value={item.id}/>}<label>মেনুর নাম<input name="label" required maxLength={120} defaultValue={item?.label}/></label><label>লিংক<input name="href" required maxLength={2048} defaultValue={item?.href} placeholder="/stories" list={listId}/></label><datalist id={listId}><option value="/"/><option value="/stories"/><option value="/magazines"/><option value="/account"/>{categories.map(c=><option key={c.id} value={`/stories?category=${c.slug}`}>{c.name}</option>)}</datalist><label>মূল মেনু<select name="parentId" defaultValue={item?.parentId ?? ""}><option value="">এটি মূল মেনু</option>{parents.filter(p=>p.id!==item?.id).map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label><label>ক্রম (ছোট সংখ্যা আগে)<input name="position" type="number" min={0} max={9999} defaultValue={item?.position ?? 0} required/></label><button className="btn dark" disabled={pending}>মেনু সংরক্ষণ</button><Result {...state}/></form>{item && <form action={remove} onSubmit={e=>{if(!window.confirm("এই মেনু মুছে ফেলবেন?")) e.preventDefault();}}><input type="hidden" name="id" value={item.id}/><button className="btn light" disabled={removing}>মেনু মুছুন</button><Result {...deleted}/></form>}</div>;
}
