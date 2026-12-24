"use client";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Script from "next/script";
import type { CashfreeEnvironment } from "@/lib/cashfree";
declare global {interface Window {Cashfree?: (options:{mode:string})=>{checkout:(options:{paymentSessionId:string;redirectTarget:string})=>Promise<{error?:{message?:string}}>};}}
export default function CheckoutForm({ kind, id, phone, guestEmail, quotedPrice, expectedMode }: {
  kind: "issue" | "plan" | "print_plan" | "popup"; id: string; phone?: string; guestEmail?: string; quotedPrice?: number;
  expectedMode?: CashfreeEnvironment;
}) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const attempt = useRef<string | undefined>(undefined);
  const router = useRouter();
  const print = kind === "print_plan";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!loaded || pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true);
    setMessage("");
    try {
      if (!window.Cashfree) throw new Error("পেমেন্ট পৃষ্ঠা লোড হয়নি।");
      if (guestEmail !== undefined) attempt.current ??= crypto.randomUUID();
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(data), kind, id, quotedPrice, expectedMode, attemptId: attempt.current }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "পেমেন্ট শুরু করা যায়নি।");
      if (result.redirectTo) {
        router.replace(result.redirectTo);
        return;
      }
      const checkout = window.Cashfree({ mode: result.mode });
      const outcome = await checkout.checkout({ paymentSessionId: result.paymentSessionId, redirectTarget: "_self" });
      if (outcome.error) throw new Error(outcome.error.message || "পেমেন্ট শুরু করা যায়নি।");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "আবার চেষ্টা করুন।");
    } finally {
      setPending(false);
    }
  }

  return <>
    <Script src="https://sdk.cashfree.com/js/v3/cashfree.js" onReady={() => setLoaded(true)} onError={() => setMessage("পেমেন্ট পৃষ্ঠা লোড হয়নি।")} />
    <form className="content-form" method="post" onSubmit={submit}>
      {guestEmail !== undefined && <>
        <label>ইমেল<input name="email" type="email" autoComplete="email" maxLength={254} defaultValue={guestEmail} required aria-describedby="checkout-email-help" /></label>
        <small id="checkout-email-help">{print ? "অর্ডারের রসিদ ও পাঠানোর খবর এই ইমেলে পাবেন।" : "কেনা সংখ্যাটি পড়তে পরে এই ইমেলটি ব্যবহার করুন।"}</small>
      </>}
      {print && <>
        <label>প্রাপকের নাম<input name="recipient" autoComplete="shipping name" maxLength={120} required /></label>
        <label>ডাক ঠিকানা<textarea name="address" autoComplete="shipping street-address" maxLength={300} rows={3} required /></label>
        <label>শহর বা জেলা<input name="city" autoComplete="shipping address-level2" maxLength={100} required /></label>
        <label>রাজ্য বা কেন্দ্রশাসিত অঞ্চল<input name="state" autoComplete="shipping address-level1" maxLength={100} required /></label>
        <label>পিন কোড<input name="pin" inputMode="numeric" autoComplete="shipping postal-code" pattern="[1-9][0-9]{5}" maxLength={6} required /></label>
      </>}
      <label>মোবাইল নম্বর<input name="phone" type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[0-9]{10}" maxLength={10} required defaultValue={phone} readOnly={!!phone} aria-describedby="phone-help" /></label>
      <small id="phone-help">{phone ? "বুকিংয়ের সময় দেওয়া মোবাইল নম্বর।" : "১০ অঙ্কের ভারতীয় মোবাইল নম্বর দিন।"}</small>
      <button type="submit" className="btn dark" disabled={pending || !loaded}>{pending ? "অপেক্ষা করুন…" : "পেমেন্টে যান"}</button>
      {message && <p role="alert">{message}</p>}
    </form>
  </>;
}
