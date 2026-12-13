"use client";

import { useEffect, useState } from "react";
import { LoadingIndicator } from "./loading-indicator";

export default function RouteLoading({ label }: { label: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timeout = window.setTimeout(() => setSlow(true), 8000);
    return () => window.clearTimeout(timeout);
  }, []);

  return <section className="panel route-recovery">
    <div role="status" aria-live="polite">
      <LoadingIndicator label={label} />
      {slow && <p>পৃষ্ঠা খুলতে স্বাভাবিকের চেয়ে বেশি সময় লাগছে।</p>}
    </div>
    {slow && <button type="button" className="btn light" onClick={() => window.location.reload()}>আবার চেষ্টা করুন</button>}
  </section>;
}
