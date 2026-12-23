"use client";
import { useState,type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { registrationEmailKey } from "@/lib/customer-rules";
import { useHydrated } from "@/lib/use-hydrated";
export default function RegisterForm({ loginHref }: { loginHref: string }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const ready = useHydrated();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) return;
    const data = new FormData(event.currentTarget);
    if (data.get("acceptedTerms") !== "on") {
      setMessage("অ্যাকাউন্ট তৈরি করতে শর্তাবলিতে সম্মতি দিন।");
      return;
    }
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    setPending(true);
    setMessage("");
    try {
      const result = await authClient.$fetch("/sign-up/email", {
        method: "POST",
        body: {
          name: String(data.get("name") ?? "").trim(),
          email,
          password: String(data.get("password") ?? ""),
          acceptedTerms: true,
          callbackURL: `${loginHref}&verification=complete`,
        },
      });
      if (result.error) {
        setMessage(result.error.status === 429 ? "অনেকবার চেষ্টা হয়েছে। একটু পরে আবার চেষ্টা করুন।" : "নিবন্ধন করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।");
        setPending(false);
        return;
      }
      try { sessionStorage.setItem(registrationEmailKey, email); } catch { /* Prefill is optional. */ }
      window.location.replace(`${loginHref}&verification=sent`);
    } catch {
      setMessage("নিবন্ধন করা যায়নি। পরে আবার চেষ্টা করুন।");
      setPending(false);
    }
  }

  return <form className="content-form registration-form" method="post" onSubmit={submit}>
      <label>নাম<input name="name" autoComplete="name" maxLength={120} required /></label>
      <label>ইমেল<input name="email" type="email" autoComplete="email" required /></label>
      <label>পাসওয়ার্ড<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
      <small>পাসওয়ার্ড অন্তত ১২ অক্ষরের হতে হবে।</small>
      <div className="registration-consent">
        <input id="accepted-terms" name="acceptedTerms" type="checkbox" required />
        <div>
          <label htmlFor="accepted-terms">আমি শর্তাবলিতে সম্মত।</label>
          <small><a className="text-link" href="/terms-and-conditions" target="_blank" rel="noopener">শর্তাবলি</a> ও <a className="text-link" href="/privacy-policy" target="_blank" rel="noopener">গোপনীয়তা নীতি</a> পড়ুন।</small>
        </div>
      </div>
      <button type="submit" className="btn dark" disabled={!ready || pending}>{pending ? "অপেক্ষা করুন…" : "অ্যাকাউন্ট তৈরি করুন"}</button>
      {message && <p className="form-error" role="alert">{message}</p>}
    </form>;
}
