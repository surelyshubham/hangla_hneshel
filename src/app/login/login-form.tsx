"use client";
import Link from "@/app/components/pending-link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import AdSlot from "@/app/components/ad-slot";
import { PendingLabel } from "@/app/components/loading-indicator";
import SiteLogo from "@/app/components/site-logo";

export default function LoginForm({ returnTo, checkoutPath }: { returnTo: string; checkoutPath?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();
  const registerHref = checkoutPath ? `/register?next=${encodeURIComponent(checkoutPath)}` : "/register";
  const issueCheckoutPath = checkoutPath?.startsWith("/checkout/issue/") ? checkoutPath : undefined;
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setMessage("");
    try {
      const result = await authClient.signIn.email({ email: email.trim().toLowerCase(), password });
      if (result.error) { setMessage("লগইন করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।"); return; }
      router.replace(returnTo);
    } catch { setMessage("লগইন করা যায়নি। পরে আবার চেষ্টা করুন।"); }
    finally { setPending(false); }
  }
  return <>
    <header className="simple-brand-header"><div className="shell"><SiteLogo /></div></header>
    <main className="shell section">
      <Link className="text-link" href={issueCheckoutPath ?? "/"}>{issueCheckoutPath ? "← সংখ্যায় ফিরুন" : "← হোমে ফিরুন"}</Link>
      <div className="login-panel">
        <span className="eyebrow">হ্যাংলা হেঁশেল</span>
        <h1 className="section-title">লগইন করুন</h1>
        <p className="muted">আপনার অ্যাকাউন্ট দিয়ে প্রবেশ করুন।</p>
        <form onSubmit={submit} className="content-form">
          <label>ইমেল<input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} /></label>
          <label>পাসওয়ার্ড<input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} /></label>
          <button className="btn dark" disabled={pending}><PendingLabel pending={pending} label="লগইন হচ্ছে…">লগইন</PendingLabel></button>
          {message && <p className="form-error" role="alert">{message}</p>}
        </form>
        <p><Link href={registerHref} className="text-link">নতুন অ্যাকাউন্ট তৈরি করুন →</Link></p>
        {message && checkoutPath && <Link href={`${registerHref}#verify-email`} className="text-link">যাচাই লিংক আবার পাঠান →</Link>}
      </div>
      <AdSlot className="ad-spaced" />
    </main>
  </>;
}
