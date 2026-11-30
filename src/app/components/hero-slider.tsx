"use client";
import { useRef,useState } from "react";
import Image from "next/image";
import Link from "@/app/components/pending-link";
type Slide={id:string;title:string;description:string;linkText:string;href:string};
export default function HeroSlider({slides}:{slides:Slide[]}){
  const track=useRef<HTMLDivElement>(null),[current,setCurrent]=useState(0);
  function go(index:number){const el=track.current;if(!el)return;const next=(index+slides.length)%slides.length;el.scrollTo({left:next*el.clientWidth,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});setCurrent(next);}
  return <section className="shell hero-slider" aria-label="হোমপেজের বিশেষ আয়োজন" aria-roledescription="carousel">
    {slides.length>1&&<div className="hero-controls"><button type="button" onClick={()=>go(current-1)} aria-label="আগের স্লাইড">←</button><button type="button" onClick={()=>go(current+1)} aria-label="পরের স্লাইড">→</button></div>}
    <div ref={track} className="hero-track" tabIndex={0} role="group" aria-label="স্লাইডসমূহ" onScroll={e=>{const el=e.currentTarget;setCurrent(Math.min(slides.length-1,Math.round(el.scrollLeft/el.clientWidth)));}}>
      {slides.map((slide,index)=><div className="hero hero-slide" key={slide.id} role="group" aria-roledescription="slide" aria-label={`${index+1} / ${slides.length}`}><div><span className="eyebrow">বাংলার স্বাদের ডিজিটাল ঠিকানা</span><h1>{slide.title}</h1><p>{slide.description}</p>{slide.href&&<Link className="btn dark" href={slide.href}>{slide.linkText}</Link>}</div><div className="hero-slide-image"><Image src={`/api/hero/${slide.id}`} alt="" fill sizes="(max-width: 800px) 90vw, 550px" unoptimized priority={index===0}/></div></div>)}
    </div>{slides.length>1&&<><p className="hero-slide-status" role="status">স্লাইড {current+1} / {slides.length}</p><div className="hero-markers" aria-label="স্লাইড নির্বাচন">{slides.map((slide,index)=><button key={slide.id} type="button" onClick={()=>go(index)} aria-label={`স্লাইড ${index+1}`} aria-current={current===index?"true":undefined}>{index+1}</button>)}</div></>}
  </section>;
}
