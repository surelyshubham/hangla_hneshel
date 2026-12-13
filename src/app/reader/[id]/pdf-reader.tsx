"use client";
import { useEffect,useState,type FormEvent } from "react";
import Link from "@/app/components/pending-link";
import Image from "next/image";
import AdSlot from "@/app/components/ad-slot";
import { LoadingIndicator } from "@/app/components/loading-indicator";
import SiteLogo from "@/app/components/site-logo";
import type { ProductCheckoutAccess } from "@/lib/cashfree";
import { issueCanBePurchased } from "@/lib/reader-rules";
import { productCheckoutMessage } from "@/lib/payment-rules";

type Issue={id:string;title:string;magazineTitle:string;previewPageCount:number;pageCount:number;isPremium:boolean;priceInPaisa:number};
function playTurn(){
  try {const audio=new AudioContext();const duration=.17,buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate), samples=buffer.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*Math.pow(1-i/samples.length,2);const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();filter.type="bandpass";filter.frequency.value=900;gain.gain.value=.12;source.buffer=buffer;source.connect(filter).connect(gain).connect(audio.destination);source.onended=()=>{void audio.close();};source.start();} catch { /* Audio is optional. */ }
}
export default function PdfReader({issue,hasAccess=false,checkout,subscriptionEnabled}:{issue:Issue;hasAccess?:boolean;checkout:ProductCheckoutAccess;subscriptionEnabled:boolean}) {
  const [page,setPage]=useState(1),[input,setInput]=useState("1"),[sound,setSound]=useState(false),[direction,setDirection]=useState("forward"),[error,setError]=useState(""),[imageError,setImageError]=useState(false),[imageLoaded,setImageLoaded]=useState(false),[zoom,setZoom]=useState(100);
  const [attempt, setAttempt] = useState(0);
  const locked=issue.isPremium && !hasAccess && page>issue.previewPageCount;
  const priced = issueCanBePurchased(issue);
  const purchaseLink = priced && (checkout === "ready" || checkout === "sign-in");
  const purchaseNotice = priced && checkout !== "ready" && checkout !== "sign-in"
    ? productCheckoutMessage[checkout] : "এই পৃষ্ঠা প্রিমিয়াম সংখ্যার অংশ।";
  useEffect(() => {
    if (locked || imageLoaded || imageError) return;
    const timeout = setTimeout(() => setImageError(true), 12000);
    return () => clearTimeout(timeout);
  }, [attempt, imageError, imageLoaded, locked, page]);
  const number=new Intl.NumberFormat("bn-BD");
  function go(next:number){if(!Number.isInteger(next)||next<1||next>issue.pageCount){setError(`১ থেকে ${number.format(issue.pageCount)} পর্যন্ত একটি পৃষ্ঠা নম্বর দিন।`);return;}if(next===page){setError("");return;}setDirection(next>page?"forward":"back");setImageError(false);setImageLoaded(false);setPage(next);setInput(String(next));setError("");if(sound)playTurn();}
  function jump(event:FormEvent<HTMLFormElement>){event.preventDefault();const normalized=input.replace(/[০-৯]/g,c=>String("০১২৩৪৫৬৭৮৯".indexOf(c)));if(!/^[0-9]+$/.test(normalized)){setError("সঠিক পৃষ্ঠা নম্বর দিন।");return;}go(Number(normalized));}
  return <main className="reader-page pdf-reader">
    <header className="reader-header"><div className="reader-header-start"><SiteLogo className="brand-logo reader-logo"/><Link className="reader-back" href="/magazines">← ম্যাগাজিনে ফিরুন</Link></div><div className="reader-heading"><strong>{issue.title}</strong><small>{issue.magazineTitle}</small></div><Link className="reader-subscribe" href={subscriptionEnabled ? "/subscribe" : "/magazines"}>{subscriptionEnabled ? "সাবস্ক্রিপশন" : "সব সংখ্যা"}</Link></header>
    {issue.isPremium && !hasAccess && <div className="reader-banner">প্রথম {number.format(issue.previewPageCount)} পৃষ্ঠা বিনামূল্যে। {purchaseLink ? "সম্পূর্ণ সংখ্যা কিনতে পারেন।" : purchaseNotice}</div>}
    <div className="pdf-toolbar"><div className="reader-paging"><button type="button" disabled={page===1} onClick={()=>go(page-1)} aria-label="আগের পাতা">←</button><span aria-live="polite">পৃষ্ঠা {number.format(page)} / {number.format(issue.pageCount)}</span><button type="button" disabled={page===issue.pageCount} onClick={()=>go(page+1)} aria-label="পরের পাতা">→</button></div><form onSubmit={jump} className="page-jump"><label htmlFor="page-number">পৃষ্ঠা নম্বর</label><input id="page-number" type="text" inputMode="numeric" value={input} onChange={e=>setInput(e.target.value)} aria-describedby={error ? "page-error":undefined}/><button type="submit">যান</button></form><div className="reader-paging"><button type="button" disabled={zoom===80} onClick={()=>setZoom(zoom-10)} aria-label="ছোট করুন">−</button><span>{zoom}%</span><button type="button" disabled={zoom===140} onClick={()=>setZoom(zoom+10)} aria-label="বড় করুন">+</button></div><button type="button" className="sound-toggle" aria-pressed={sound} onClick={()=>setSound(!sound)}>{sound ? "🔊 শব্দ চালু" : "🔇 শব্দ বন্ধ"}</button></div>
    {error && <p id="page-error" role="alert" className="page-error">{error}</p>}
    <div className="pdf-stage"><article key={page} className={`pdf-page ${locked||imageLoaded?`turn-${direction}`:""}`} style={{width:`calc(min(700px, 100%) * ${zoom/100})`}} onContextMenu={event=>event.preventDefault()}>
      {locked ? <div className="lock-content"><span className="lock-icon" aria-hidden="true">🔒</span><span className="eyebrow">বিনামূল্যের প্রিভিউ শেষ</span><h1>বাকি পাতাগুলো পড়ুন</h1><p>{purchaseLink ? "এই পৃষ্ঠাটি পড়তে সংখ্যাটি কিনুন।" : purchaseNotice}</p>{purchaseLink && <Link className="btn dark" href={`/checkout/issue/${issue.id}`}>{checkout === "sign-in" ? "কিনতে লগইন করুন" : "এই সংখ্যা কিনুন"}</Link>} <Link className="btn light" href={subscriptionEnabled ? "/subscribe" : "/magazines"}>{subscriptionEnabled ? "সাবস্ক্রিপশন দেখুন →" : "সব সংখ্যা দেখুন →"}</Link></div> : <>{imageError ? <div className="pdf-error" role="alert"><p>পাতাটি দেখানো যাচ্ছে না।</p><button type="button" className="btn light" onClick={() => { setAttempt(attempt + 1); setImageError(false); }}>আবার চেষ্টা করুন</button></div> : <>{!imageLoaded && <div className="pdf-page-loading"><LoadingIndicator label="পৃষ্ঠা লোড হচ্ছে…" /></div>}<Image src={`/api/issues/${issue.id}/pages/${page}${attempt ? `?retry=${attempt}` : ""}`} loading="eager" alt={`${issue.title} — পৃষ্ঠা ${number.format(page)}`} width={1200} height={1800} unoptimized draggable={false} style={{visibility:imageLoaded?"visible":"hidden"}} onLoad={()=>setImageLoaded(true)} onError={()=>setImageError(true)}/></>}<span className="pdf-watermark" aria-hidden="true">হ্যাংলা হেঁশেল · ব্যক্তিগত পাঠ</span></>}
    </article></div><div className="reader-bottom"><span>{hasAccess ? "সম্পূর্ণ সংখ্যা" : issue.isPremium ? `ফ্রি প্রিভিউ · ${number.format(issue.previewPageCount)} পৃষ্ঠা`:"বিনামূল্যে পাঠ"}</span><button type="button" className="text-link reader-next" disabled={page===issue.pageCount} onClick={()=>go(page+1)}>পরের পাতা →</button></div><div className="reader-ad"><AdSlot/></div>
  </main>;
}
