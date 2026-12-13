"use client";
import { useState,type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
export default function RegisterForm({ loginHref }: { loginHref: string }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setMessage("");
    try {
      const result = await authClient.signUp.email({
        name: String(data.get("name") ?? "").trim(),
        email: String(data.get("email") ?? "").trim().toLowerCase(),
        password: String(data.get("password") ?? ""),
        callbackURL: loginHref,
      });
      setMessage(result.error ? "নিবন্ধন করা যায়নি। তথ্য যাচাই করুন।" : "নিবন্ধন সম্পূর্ণ করতে ইমেলে পাঠানো যাচাই লিংক খুলুন।");
    } catch {
      setMessage("নিবন্ধন করা যায়নি। পরে আবার চেষ্টা করুন।");
    } finally {
      setPending(false);
    }
  }

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    try {
      await authClient.sendVerificationEmail({
        email: String(data.get("email") ?? "").trim().toLowerCase(),
        callbackURL: loginHref,
      });
    } catch {
      // Give the same response regardless of the address or delivery outcome.
    } finally {
      setMessage("ইমেল ঠিকানাটি নিবন্ধিত ও যাচাই বাকি থাকলে নতুন লিংক পাঠানো হবে।");
      setPending(false);
    }
  }

  return <>
    <form className="content-form" onSubmit={submit}>
      <label>নাম<input name="name" autoComplete="name" maxLength={120} required /></label>
      <label>ইমেল<input name="email" type="email" autoComplete="email" required /></label>
      <label>পাসওয়ার্ড<input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
      <small>পাসওয়ার্ড অন্তত ১২ অক্ষরের হতে হবে।</small>
      <button className="btn dark" disabled={pending}>{pending ? "অপেক্ষা করুন…" : "অ্যাকাউন্ট তৈরি করুন"}</button>
    </form>
    <form id="verify-email" className="content-form" onSubmit={resend}>
      <label>যাচাই লিংক আবার পেতে ইমেল<input name="email" type="email" autoComplete="email" required /></label>
      <button className="btn light" disabled={pending}>যাচাই লিংক পাঠান</button>
    </form>
    {message && <p role="status">{message}</p>}
  </>;
}
