import type { Metadata } from "next";
import Link from "@/app/components/pending-link";

export const metadata: Metadata = {
  title: "ম্যাগাজিন সরবরাহ নীতি | হ্যাংলা হেঁশেল",
  description: "অনলাইন ম্যাগাজিন পড়ার নিয়ম ও ডাকযোগে ছাপা কপি পাওয়ার তথ্য।",
};

export default function DeliveryPage() {
  return (
    <article className="information-copy">
      <h1 className="section-title">ম্যাগাজিন সরবরাহ নীতি</h1>

      <section>
        <h2>কখন ও কোথায় পড়তে পারবেন</h2>
        <p>পেমেন্ট যাচাই হয়ে গেলে একই অ্যাকাউন্টে পড়ার সুযোগ স্বয়ংক্রিয়ভাবে চালু হয়। <Link href="/account/library">আমার সংগ্রহ</Link> থেকে সংখ্যা খুলে ওয়েব রিডারে পড়ুন। সাবস্ক্রিপশনের মেয়াদ <Link href="/account/subscription">আমার সাবস্ক্রিপশন</Link> অংশে দেখা যায়।</p>
      </section>

      <section>
        <h2>ডাকযোগে ছাপা কপি</h2>
        <p>বারো মাসের ছাপা প্ল্যানের দামে জিএসটি ও ডাক খরচ অন্তর্ভুক্ত। ভারতের যে ডাক ঠিকানা চেকআউটে দেবেন, সেই ঠিকানায় ছাপা কপি পাঠানো হবে। অর্ডারের রসিদ ও পাঠানোর তথ্য চেকআউটে দেওয়া ইমেলে পাবেন। ঠিকানা বদলাতে বা পাঠানোর খবর জানতে অর্ডার নম্বর দিয়ে <Link href="/contact">যোগাযোগ করুন</Link>।</p>
      </section>
      <section>
        <h2>পেমেন্ট অপেক্ষমাণ থাকলে</h2>
        <p>অনলাইন অর্ডারের অবস্থা <Link href="/account/history">পেমেন্টের ইতিহাসে</Link> দেখুন। ছাপা কপির অর্ডারের জন্য চেকআউটের রসিদ পৃষ্ঠায় অবস্থা দেখুন। টাকা কেটে যাওয়ার পর পেমেন্ট অপেক্ষমাণ থাকলে আবার অর্ডার দেওয়ার আগে <Link href="/contact">আমাদের সঙ্গে যোগাযোগ করুন</Link>।</p>
      </section>
    </article>
  );
}
