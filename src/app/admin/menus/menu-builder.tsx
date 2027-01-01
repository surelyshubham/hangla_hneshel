"use client";

import { useActionState, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { flattenMenu, indentMenu, moveMenu, outdentMenu, type MenuItem } from "@/lib/menu-order";
import { deleteMenu, saveMenu, saveMenuOrder, type State } from "../navigation/actions";
import { PendingLabel } from "@/app/components/loading-indicator";
import { useHydrated } from "@/lib/use-hydrated";
import { groupCategories, type Category } from "@/lib/categories";
import { storyListPath } from "@/lib/story-paths";

const empty:State={message:""};
function MenuFields({ item, categories, position, disabled, onAdd }: {
  item?: MenuItem; categories: Category[]; position: number; disabled: boolean; onAdd?: (label: string, href: string) => void;
}) {
  const [state,action,pending]=useActionState(saveMenu,empty);
  const [removed,remove,removing]=useActionState(deleteMenu,empty);
  const listId=useId();
  return <div className="menu-fields">
    <form action={onAdd ? undefined : action} className="content-form" aria-label={item ? `${item.label} সম্পাদনা` : "নতুন মেনু যোগ করুন"}
      onSubmit={onAdd ? event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const label = String(data.get("label") ?? "").trim();
        const href = String(data.get("href") ?? "").trim();
        if (label && href) {
          onAdd(label, href);
          event.currentTarget.reset();
        }
      } : undefined}>
      {item && <input type="hidden" name="id" value={item.id}/>}
      <input type="hidden" name="parentId" value={item?.parentId ?? ""}/><input type="hidden" name="position" value={item?.position ?? position}/>
      <label>মেনুতে যে নাম দেখাবে<input name="label" required maxLength={120} defaultValue={item?.label} disabled={disabled}/></label>
      <label>লিংক<input name="href" required maxLength={2048} defaultValue={item?.href} placeholder="/stories" list={listId} disabled={disabled}/></label>
      <datalist id={listId}><option value="/"/><option value="/stories"/><option value="/magazines"/><option value="/account"/><option value="/subscribe"/>{categories.map(c=><option key={c.id} value={storyListPath(c.slug)}>{c.name}</option>)}</datalist>
      <small>ওয়েবসাইটের লিংক লিখুন, অথবা তালিকা থেকে একটি বিভাগ বেছে নিন।</small>
      <button className="btn dark" disabled={disabled||pending}><PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">{item ? "তথ্য সংরক্ষণ" : "মেনুতে যোগ করুন"}</PendingLabel></button>
      {state.message && <p role="status" className={state.success ? "form-success":"form-error"}>{state.message}</p>}
    </form>
    {item && <form action={remove} onSubmit={e=>{if(!window.confirm(`“${item.label}” মেনু থেকে সরাতে চান?`)) e.preventDefault();}}><input type="hidden" name="id" value={item.id}/><button className="menu-delete" disabled={disabled||removing}><PendingLabel pending={removing} label="সরানো হচ্ছে…">মেনু থেকে সরান</PendingLabel></button>{removed.message && <p role="status" className={removed.success ? "form-success":"form-error"}>{removed.message}</p>}</form>}
  </div>;
}

function SortableItem({item,persistedItem,index,items,dirty,disabled,onMove,onRemove,categories}:{
  item: MenuItem; persistedItem?: MenuItem; index: number; items: MenuItem[]; dirty: boolean; disabled: boolean;
  onMove: (kind: "up" | "down" | "indent" | "outdent", id: string) => void; onRemove: (id: string) => void; categories: Category[];
}) {
  const {attributes,listeners,setNodeRef,setActivatorNodeRef,transform,transition,isDragging}=useSortable({id:item.id,disabled});
  const hasChildren=items.some(i=>i.parentId===item.id);
  const hasPreviousRoot=items.slice(0,index).some(i=>i.parentId===null);
  return <li ref={setNodeRef} style={{transform:CSS.Transform.toString(transform),transition}} className={`menu-builder-item${item.parentId ? " is-child":""}${isDragging ? " is-dragging":""}`}>
    <div className="menu-item-row">
      <button ref={setActivatorNodeRef} type="button" className="menu-grab" {...attributes} {...listeners}
        disabled={disabled} aria-label={`${item.label} সরাতে ধরুন`} title="ধরে টানুন">⠿</button>
      <div className="menu-item-name"><strong>{item.label}</strong><small>{item.parentId ? "সাবমেনু" : "মূল মেনু"} · {item.href}</small></div>
      <div className="menu-move-buttons" aria-label={`${item.label} সরানোর উপায়`}>
        <button type="button" onClick={()=>onMove("up",item.id)} disabled={disabled||index===0} aria-label={`${item.label} উপরে সরান`}>↑</button>
        <button type="button" onClick={()=>onMove("down",item.id)} disabled={disabled||index===items.length-1 || (hasChildren && !items.slice(index+1).some(i=>!i.parentId))} aria-label={`${item.label} নিচে সরান`}>↓</button>
        {item.parentId ? <button type="button" onClick={()=>onMove("outdent",item.id)} disabled={disabled} aria-label={`${item.label} মূল মেনু করুন`}>← মূল মেনু</button> : <button type="button" onClick={()=>onMove("indent",item.id)} disabled={disabled||hasChildren||!hasPreviousRoot} aria-label={`${item.label} সাবমেনু করুন`}>→ সাবমেনু</button>}
        {!persistedItem && <button type="button" onClick={() => onRemove(item.id)} disabled={disabled}>খসড়া লিংক সরান</button>}
      </div>
    </div>
    {persistedItem && <details><summary>নাম বা লিংক বদলান</summary>{dirty && <p className="muted">তথ্য বদলানোর আগে মেনুর বিন্যাস সংরক্ষণ করুন।</p>}<MenuFields item={persistedItem} categories={categories} position={persistedItem.position} disabled={disabled||dirty}/></details>}
  </li>;
}

export default function MenuBuilder({initial,categories}:{initial:MenuItem[];categories:Category[]}) {
  const [items,setItems]=useState(()=>flattenMenu(initial));
  const [baseline,setBaseline]=useState(initial);
  const [status,setStatus]=useState("");
  const [categoryChoice, setCategoryChoice] = useState("");
  const [pending,startTransition]=useTransition();
  const ready = useHydrated();
  const disabled = !ready || pending;
  const router=useRouter();
  const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:6}}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
  const dirty=JSON.stringify(items.map(({id,parentId})=>({id,parentId})))!==JSON.stringify(flattenMenu(baseline).map(({id,parentId})=>({id,parentId})));
  const groups = groupCategories(categories);
  function update(next:MenuItem[], label:string) { if(JSON.stringify(next)===JSON.stringify(items)) return; setItems(next); setStatus(`${label}। পরিবর্তন প্রকাশ করতে মেনু সংরক্ষণ করুন।`); }
  function add(label: string, href: string) {
    update([...items, { id: crypto.randomUUID(), label, href, parentId: null, position: items.length }], `${label} যোগ হয়েছে`);
  }
  function removeNew(id: string) {
    const remaining = items.filter(item => item.id !== id).map(item => item.parentId === id ? { ...item, parentId: null } : item);
    update(flattenMenu(remaining), "খসড়া লিংক সরানো হয়েছে");
  }
  function move(kind:"up"|"down"|"indent"|"outdent",id:string) {
    const index=items.findIndex(i=>i.id===id), item=items[index]; if(!item) return;
    if(kind==="indent") return update(indentMenu(items,id),`${item.label} সাবমেনু হয়েছে`);
    if(kind==="outdent") return update(outdentMenu(items,id),`${item.label} মূল মেনু হয়েছে`);
    let target=index+(kind==="up"?-1:1);
    if(kind==="down" && !item.parentId) while(target<items.length && items[target].parentId===id) target++;
    if(items[target]) update(moveMenu(items,id,items[target].id),`${item.label} ${kind==="up"?"উপরে":"নিচে"} সরানো হয়েছে`);
  }
  function onDragEnd({active,over,delta}:DragEndEvent) {
    if(!over) return;
    const id=String(active.id), item=items.find(i=>i.id===id); if(!item) return;
    let next=moveMenu(items,id,String(over.id));
    if(delta.x>35) next=indentMenu(next,id); else if(delta.x < -35) next=outdentMenu(next,id);
    update(next,`${item.label} সরানো হয়েছে`);
  }
  function save() {
    startTransition(async () => {
      try {
        const result = await saveMenuOrder(items, baseline);
        setStatus(result.message);
        if (result.success) {setBaseline(items);router.refresh();}
      } catch {
        setStatus("মেনু সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।");
      }
    });
  }
  return <>
    <div className="panel-head"><div><h2>মেনু সাজান</h2><p className="muted">⠿ ধরে উপরে বা নিচে টানুন। সাবমেনু করতে একটু ডানে, মূল মেনু করতে বামে টানুন। বোতাম দিয়েও সরাতে পারবেন।</p></div></div>
    <div className="menu-builder-layout"><section className="panel menu-add-panel">
      <h2>মেনু যোগ করুন</h2>
      <form className="content-form" onSubmit={event => {
        event.preventDefault();
        const category = categories.find(item => item.id === categoryChoice);
        if (!category) return;
        add(category.name, storyListPath(category.slug));
        setCategoryChoice("");
      }}>
        <label>বিভাগ বা উপবিভাগ
          <select value={categoryChoice} onChange={event => setCategoryChoice(event.target.value)} disabled={disabled}>
            <option value="">বিভাগ বেছে নিন</option>
            {groups.map(({ category, children }) => children.length ? (
              <optgroup key={category.id} label={category.name}>
                <option value={category.id}>{category.name}</option>
                {children.map(child => <option key={child.id} value={child.id}>{child.name}</option>)}
              </optgroup>
            ) : <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <button className="btn light" disabled={disabled || !categoryChoice}>বিভাগ মেনুতে যোগ করুন</button>
      </form>
      <MenuFields categories={categories} position={items.length} disabled={disabled} onAdd={add}/>
      <p className="muted">ওয়েবসাইটের মেনুতে আপনার সংরক্ষিত লিংকগুলো দেখা যাবে। সব বিভাগ গল্পের পাতায় রয়েছে।</p>
    </section>
    <section className="panel menu-list-panel"><div className="menu-list-heading"><div><h2>আপনার মেনু</h2><span className="muted">সাবমেনু মূল মেনুর নিচে একটু ডানে দেখা যায়।</span></div><button type="button" className="btn dark" onClick={save} disabled={!dirty||disabled}><PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">মেনু সংরক্ষণ করুন</PendingLabel></button></div>
      {items.length ? <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}><SortableContext items={items.map(i=>i.id)} strategy={verticalListSortingStrategy}><ol className="menu-builder-list">{items.map((item,index)=><SortableItem key={item.id} item={item} persistedItem={baseline.find(row=>row.id===item.id)} index={index} items={items} dirty={dirty} disabled={disabled} onMove={move} onRemove={removeNew} categories={categories}/>)}</ol></SortableContext></DndContext> : <p>এখনো মেনু যোগ করা হয়নি।</p>}
      <p role="status" className="menu-status">{status}</p>{dirty && <p className="menu-unsaved">আপনার পরিবর্তন এখনো সংরক্ষিত হয়নি।</p>}
    </section></div>
  </>;
}
