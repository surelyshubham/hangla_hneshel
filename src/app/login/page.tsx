import { checkoutReturnPath } from "@/lib/customer-rules";
import { emailConfigured } from "@/lib/brevo";
import LoginForm from "./login-form";

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string | string[]; verification?: string; error?: string }>;
}) {
  const { next, verification, error } = await searchParams;
  const checkoutPath = checkoutReturnPath(next);
  const callback = new URLSearchParams({ verification: "complete" });
  if (checkoutPath) callback.set("next", checkoutPath);
  else if (next === "account") callback.set("next", next);
  return <LoginForm
    returnTo={checkoutPath ?? (next === "account" ? "/account" : "/after-login")}
    checkoutPath={checkoutPath}
    verificationCallback={emailConfigured() ? `/login?${callback}` : undefined}
    verificationNotice={verification === "sent" ? "sent" : verification === "complete" ? (error ? "expired" : "complete") : undefined}
  />;
}
