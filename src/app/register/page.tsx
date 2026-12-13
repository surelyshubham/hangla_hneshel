import SiteLogo from "@/app/components/site-logo";
import Link from "@/app/components/pending-link";
import { emailConfigured } from "@/lib/brevo";
import { checkoutReturnPath } from "@/lib/customer-rules";
import RegisterForm from "./register-form";

export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const checkoutPath = checkoutReturnPath(next);
  const loginHref = checkoutPath ? `/login?next=${encodeURIComponent(checkoutPath)}` : "/login?next=account";
  return (
    <>
      <header className="simple-brand-header"><div className="shell"><SiteLogo /></div></header>
      <main className="shell section">
        <div className="login-panel">
          <h1>নতুন পাঠক অ্যাকাউন্ট</h1>
          <p>অ্যাকাউন্ট খোলার আগে <Link className="text-link" href="/privacy-policy">গোপনীয়তা নীতি</Link> ও <Link className="text-link" href="/terms-and-conditions">শর্তাবলি</Link> পড়ে নিন।</p>
          {emailConfigured() ? <RegisterForm loginHref={loginHref} /> : <p>নতুন অ্যাকাউন্ট নিবন্ধন শীঘ্রই চালু হবে।</p>}
          <Link className="text-link" href={loginHref}>আগে থেকেই অ্যাকাউন্ট আছে? লগইন করুন</Link>
        </div>
      </main>
    </>
  );
}
