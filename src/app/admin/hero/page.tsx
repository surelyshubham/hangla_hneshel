import { asc } from "drizzle-orm";
import { heroSlides } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import { requireRole } from "@/lib/authorization";
import { SlideForm,SlideItem } from "./slide-form";
export const dynamic="force-dynamic";
export default async function HeroAdmin(){await requireRole(["administrator"]);const slides=await getDatabase().select({id:heroSlides.id,title:heroSlides.title,description:heroSlides.description,linkText:heroSlides.linkText,href:heroSlides.href,position:heroSlides.position,active:heroSlides.active}).from(heroSlides).orderBy(asc(heroSlides.position),asc(heroSlides.createdAt));return <><div className="panel-head"><div><h2>হোমপেজ স্লাইড</h2><span className="muted">ছবি ও লেখা যোগ করুন; ক্রম বদলে সাজান</span></div></div><section className="panel"><h2>নতুন স্লাইড</h2><SlideForm/></section><section><h2>সকল স্লাইড</h2>{slides.map(slide=><SlideItem key={slide.id} slide={slide}/>)}{!slides.length&&<p>এখনো কোনো স্লাইড নেই।</p>}</section></>;}
