"use client";
import { useActionState } from "react";
import Image from "next/image";
import { saveSlide,removeSlide } from "./actions";
import { PendingLabel } from "@/app/components/loading-indicator";
type Slide={id:string;title:string;description:string;linkText:string;href:string;position:number;active:boolean};
export function SlideForm({slide}:{slide?:Slide}) {
  const [state,action,pending]=useActionState(saveSlide,{message:""});
  return <form action={action} className="content-form" key={slide?.id??"new"}>
    {slide&&<input type="hidden" name="id" value={slide.id}/>}
    <label>শিরোনাম<input name="title" required maxLength={160} defaultValue={slide?.title}/></label>
    <label>বিবরণ<textarea name="description" maxLength={500} defaultValue={slide?.description}/></label>
    <label>বাটনের লেখা (ঐচ্ছিক)<input name="linkText" maxLength={80} defaultValue={slide?.linkText}/></label>
    <label>সাইটের লিংক (ঐচ্ছিক)<input name="href" maxLength={1000} placeholder="/magazines" defaultValue={slide?.href}/></label>
    <label>প্রদর্শনের ক্রম<input type="number" name="position" min="0" max="9999" defaultValue={slide?.position??0} required/></label>
    <label><input type="checkbox" name="active" defaultChecked={slide?.active??false}/> হোমপেজে দেখান</label>
    <label>{slide?"নতুন ছবি (ঐচ্ছিক)":"স্লাইডের ছবি"}<input type="file" name="image" accept="image/jpeg,image/png,image/webp" required={!slide}/></label>
    <small>JPEG, PNG বা WebP; সর্বোচ্চ ৭০০ KB। লিংক দিলে বাটনের লেখাও দিন।</small>
    <button className="btn dark" disabled={pending}><PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">স্লাইড সংরক্ষণ</PendingLabel></button>{state.message&&<p role="status">{state.message}</p>}
  </form>;
}
export function SlideItem({slide}:{slide:Slide}){const [state,action,pending]=useActionState(removeSlide,{message:""});return <article className="panel"><Image src={`/api/hero/${slide.id}?admin=1`} alt="" width={800} height={450} unoptimized style={{width:"100%",maxWidth:400,height:"auto"}}/><p><strong>{slide.title}</strong> · {slide.active?"সক্রিয়":"খসড়া"}</p><SlideForm slide={slide}/><form action={action} onSubmit={e=>{if(!window.confirm("এই স্লাইডটি মুছে ফেলতে চান?"))e.preventDefault();}}><input type="hidden" name="id" value={slide.id}/><button className="btn light" disabled={pending}>স্লাইড মুছুন</button>{state.message&&<p role="status">{state.message}</p>}</form></article>;}
