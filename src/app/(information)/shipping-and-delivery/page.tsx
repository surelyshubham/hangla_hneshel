import type { Metadata } from "next";
import Link from "@/app/components/pending-link";

export const metadata: Metadata = {
  title: "ডিজিটাল ডেলিভারি নীতি | হ্যাংলা হেঁশেল",
  description: "পেমেন্ট নিশ্চিত হওয়ার পর কেনা ম্যাগাজিন ও সাবস্ক্রিপশন কীভাবে পড়বেন।",
};

export default function DeliveryPage() {
  return (
    <article className="information-copy">
      <h1 className="section-title">ডিজিটাল ডেলিভারি নীতি</h1>
      <p>হ্যাংলা হেঁশেলের ম্যাগাজিন ও সাবস্ক্রিপশন অনলাইনে সরবরাহ করা হয়। কাগজের কপি পাঠানো হয় না এবং কুরিয়ার খরচ নেই।</p>

      <section>
        <h2>কখন ও কোথায় পড়তে পারবেন</h2>
        <p>পেমেন্ট যাচাই হয়ে গেলে একই অ্যাকাউন্টে পড়ার সুযোগ স্বয়ংক্রিয়ভাবে চালু হয়। <Link href="/account/library">আমার সংগ্রহ</Link> থেকে সংখ্যা খুলে ওয়েব রিডারে পড়ুন। সাবস্ক্রিপশনের মেয়াদ <Link href="/account/subscription">আমার সাবস্ক্রিপশন</Link> অংশে দেখা যায়।</p>
      </section>

      <section>
        <h2>পেমেন্ট অপেক্ষমাণ থাকলে</h2>
        <p>পেমেন্ট যাচাই হতে কিছু সময় লাগতে পারে। <Link href="/account/history">পেমেন্টের ইতিহাসে</Link> অর্ডারের অবস্থা দেখুন। অর্ডার পরিশোধিত দেখালেও পড়া না গেলে, অথবা টাকা কেটে যাওয়ার পর পেমেন্ট অপেক্ষমাণ থাকলে, নতুন করে অর্ডার দেওয়ার আগে <Link href="/contact">আমাদের সঙ্গে যোগাযোগ করুন</Link>।</p>
      </section>
    </article>
  );
}
