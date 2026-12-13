"use client";

import Link from "@/app/components/pending-link";

export default function JourneyError({ reset }: { reset: () => void }) {
  return <main className="shell section">
    <h1 className="section-title">পৃষ্ঠাটি খোলা যায়নি</h1>
    <button type="button" className="btn dark" onClick={reset}>আবার চেষ্টা করুন</button>{" "}
    <Link className="text-link" href="/">হোমে ফিরুন</Link>
  </main>;
}
