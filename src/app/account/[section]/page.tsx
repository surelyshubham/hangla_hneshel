import Link from "@/app/components/pending-link";
import { notFound } from "next/navigation";
const sections: Record<string, {title:string; description:string; empty:string; link:string; label:string}> = {
  library: {title:"আমার সংগ্রহ",description:"আপনার কেনা ও পড়ার জন্য রাখা সংখ্যাগুলো এখানে থাকবে।",empty:"আপনার সংগ্রহ এখনো খালি।",link:"/magazines",label:"ম্যাগাজিন দেখুন"},
  subscription: {title:"আমার সাবস্ক্রিপশন",description:"আপনার সদস্যপদের তথ্য ও মেয়াদ এখানে দেখা যাবে।",empty:"কোনো সক্রিয় সাবস্ক্রিপশন নেই।",link:"/subscribe",label:"সাবস্ক্রিপশন দেখুন"},
  history: {title:"পেমেন্টের ইতিহাস",description:"সাবস্ক্রিপশন ও ম্যাগাজিন কেনার বিবরণ এখানে থাকবে।",empty:"এখনো কোনো পেমেন্ট নেই।",link:"/magazines",label:"ম্যাগাজিন দেখুন"},
  profile: {title:"প্রোফাইল",description:"আপনার নাম, ইমেল ও অ্যাকাউন্টের সেটিংস এখানে পরিচালনা করতে পারবেন।",empty:"লগইন চালু হলে আপনার প্রোফাইল এখানে দেখা যাবে।",link:"/",label:"হোমে ফিরুন"},
};
export default async function AccountSection({params}:{params:Promise<{section:string}>}) {const {section}=await params;const data=sections[section];if(!data) notFound();return <><span className="eyebrow">আমার অ্যাকাউন্ট</span><h2 className="account-title">{data.title}</h2><p className="muted">{data.description}</p><div className="empty-state"><span aria-hidden="true">◇</span><h3>{data.empty}</h3><p>এই অংশের তথ্য সংযোগ পরবর্তী ধাপে চালু হবে।</p><Link className="btn light" href={data.link}>{data.label} →</Link></div></>}
