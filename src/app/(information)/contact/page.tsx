import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "যোগাযোগ | হ্যাংলা হেঁশেল",
  description: "ডিজিটাল ম্যাগাজিন, সাবস্ক্রিপশন, পেমেন্ট ও অ্যাকাউন্টের জন্য হ্যাংলা হেঁশেলের গ্রাহক সহায়তা।",
};

const supportEmail = "hanglahneshelbusiness@gmail.com";

export default function ContactPage() {
  const legalName = process.env.MERCHANT_LEGAL_NAME?.trim();
  const address = process.env.MERCHANT_BUSINESS_ADDRESS?.trim();
  const phone = process.env.MERCHANT_SUPPORT_PHONE?.trim();
  const grievanceOfficer = process.env.MERCHANT_GRIEVANCE_OFFICER?.trim();
  const grievanceEmail = process.env.MERCHANT_GRIEVANCE_EMAIL?.trim();

  return (
    <article className="information-copy">
      <h1 className="section-title">যোগাযোগ</h1>
      <p>ম্যাগাজিন পড়া, অ্যাকাউন্ট, সাবস্ক্রিপশন বা পেমেন্ট নিয়ে সাহায্য দরকার হলে আমাদের লিখুন।</p>

      <section className="information-card" aria-labelledby="customer-support">
        <h2 id="customer-support">গ্রাহক সহায়তা</h2>
        <dl className="contact-details">
          <div><dt>প্রকাশনা</dt><dd>হ্যাংলা হেঁশেল</dd></div>
          {legalName && <div><dt>ব্যবসার নিবন্ধিত নাম</dt><dd>{legalName}</dd></div>}
          {address && <div><dt>ব্যবসার ঠিকানা</dt><dd>{address}</dd></div>}
          <div><dt>ইমেল</dt><dd><a href={`mailto:${supportEmail}`}>{supportEmail}</a></dd></div>
          {phone && <div><dt>ফোন</dt><dd><a href={`tel:${phone.replace(/[^+\d]/g, "")}`}>{phone}</a></dd></div>}
        </dl>
      </section>

      <section>
        <h2>পেমেন্ট ও অভিযোগ</h2>
        {grievanceOfficer && <p>অভিযোগ নিষ্পত্তির দায়িত্বে আছেন {grievanceOfficer}।</p>}
        {grievanceEmail && <p>অভিযোগ জানান <a href={`mailto:${grievanceEmail}`}>{grievanceEmail}</a> ঠিকানায়।</p>}
        <p>ইমেলে অ্যাকাউন্টের ঠিকানা, ম্যাগাজিন বা প্ল্যানের নাম, এবং পেমেন্টের তারিখ ও পরিমাণ লিখুন। অর্ডার নম্বর বা লেনদেনের রেফারেন্স থাকলে সেটিও দিন।</p>
        <p>ইমেলে পাসওয়ার্ড, ওটিপি, ইউপিআই পিন বা কার্ডের পূর্ণ নম্বর পাঠাবেন না।</p>
      </section>
    </article>
  );
}
