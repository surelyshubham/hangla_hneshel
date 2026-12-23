"use client";
import Link from "@/app/components/pending-link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import AdSlot from "@/app/components/ad-slot";
import { PendingLabel } from "@/app/components/loading-indicator";
import SiteLogo from "@/app/components/site-logo";
import { registrationEmailKey } from "@/lib/customer-rules";
import { useHydrated } from "@/lib/use-hydrated";

const notices = {
  sent: "অ্যাকাউন্ট তৈরি হয়েছে। লগইন করতে ইমেলের যাচাই লিংক খুলুন। ইমেল না পেলে নিচ থেকে লিংকটি আবার পাঠান।",
  complete: "ইমেল যাচাই সম্পন্ন হয়েছে। এখন লগইন করুন।",
  expired: "যাচাই লিংকটি কাজ করেনি। নিচ থেকে একটি নতুন লিংক পাঠান।",
};

export default function LoginForm({ returnTo, checkoutPath, verificationCallback, verificationNotice }: {
  returnTo: string; checkoutPath?: string; verificationCallback?: string; verificationNotice?: keyof typeof notices;
}) {
  const email = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<{ text: string; failed: boolean }>();
  const ready = useHydrated();
  const registerHref = checkoutPath ? `/register?next=${encodeURIComponent(checkoutPath)}` : "/register";
  const issueCheckoutPath = checkoutPath?.startsWith("/checkout/issue/") ? checkoutPath : undefined;
  useEffect(() => {
    if (verificationNotice !== "sent") return;
    try {
      const registeredEmail = sessionStorage.getItem(registrationEmailKey);
      if (registeredEmail && email.current && !email.current.value) email.current.value = registeredEmail;
      sessionStorage.removeItem(registrationEmailKey);
    } catch { /* Prefill is optional. */ }
  }, [verificationNotice]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending || resending) return;
    const fields = new FormData(event.currentTarget);
    setPending(true);
    setMessage("");
    try {
      const result = await authClient.signIn.email({
        email: String(fields.get("email") ?? "").trim().toLowerCase(),
        password: String(fields.get("password") ?? ""),
      });
      if (result.error) {
        setMessage(result.error.code === "EMAIL_NOT_VERIFIED" || result.error.code === "FAILED_TO_CREATE_SESSION"
          ? "লগইন করা যায়নি। ইমেল যাচাই বাকি থাকলে নিচ থেকে যাচাই লিংক আবার পাঠান।"
          : "লগইন করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।");
        return;
      }
      window.location.replace(returnTo);
    } catch { setMessage("লগইন করা যায়নি। পরে আবার চেষ্টা করুন।"); }
    finally { setPending(false); }
  }

  async function resend() {
    if (!verificationCallback || !email.current) return;
    if (!email.current.validity.valid) {
      setResendNotice({ text: "যাচাই লিংক পেতে সঠিক ইমেল ঠিকানা লিখুন।", failed: true });
      email.current.focus();
      return;
    }
    setResending(true);
    setResendNotice(undefined);
    const failed = { text: "যাচাই লিংক পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।", failed: true };
    try {
      const result = await authClient.sendVerificationEmail({ email: email.current.value.trim().toLowerCase(), callbackURL: verificationCallback });
      if (result.error?.status === 429) {
        setResendNotice({ text: "অনেকবার লিংক চাওয়া হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।", failed: true });
      } else if (result.error && result.error.code !== "EMAIL_ALREADY_VERIFIED") {
        setResendNotice(failed);
      } else {
        setResendNotice({ text: "যাচাই বাকি থাকলে এই ঠিকানায় নতুন লিংক পাঠানো হবে। ইনবক্স ও স্প্যাম ফোল্ডার দেখুন।", failed: false });
      }
    } catch { setResendNotice(failed); }
    finally { setResending(false); }
  }

  return <>
    <header className="simple-brand-header"><div className="shell"><SiteLogo /></div></header>
    <main className="shell section">
      <Link className="text-link" href={issueCheckoutPath ?? "/"}>{issueCheckoutPath ? "← সংখ্যায় ফিরুন" : "← হোমে ফিরুন"}</Link>
      <div className="login-panel">
        <span className="eyebrow">হ্যাংলা হেঁশেল</span>
        <h1 className="section-title">লগইন করুন</h1>
        {verificationNotice && <p className="notice" role="status">{notices[verificationNotice]}</p>}
        <form method="post" onSubmit={submit} className="content-form">
          <label>ইমেল<input ref={email} name="email" type="email" autoComplete="username" required /></label>
          <label>পাসওয়ার্ড<input name="password" type="password" autoComplete="current-password" required /></label>
          <button type="submit" className="btn dark" disabled={!ready || pending || resending}><PendingLabel pending={pending} label="লগইন হচ্ছে…">লগইন</PendingLabel></button>
          {message && <p className="form-error" role="alert">{message}</p>}
        </form>
        {verificationCallback && <div id="verify-email" className="verification-resend">
          <button type="button" className="btn light" onClick={resend} disabled={!ready || pending || resending}>
            <PendingLabel pending={resending} label="লিংক পাঠানো হচ্ছে…">যাচাই লিংক আবার পাঠান</PendingLabel>
          </button>
          {resendNotice && <p className={resendNotice.failed ? "form-error" : "form-success"} role={resendNotice.failed ? "alert" : "status"}>{resendNotice.text}</p>}
        </div>}
        <p><Link href={registerHref} className="text-link">নতুন অ্যাকাউন্ট তৈরি করুন →</Link></p>
      </div>
      <AdSlot className="ad-spaced" />
    </main>
  </>;
}
