import { checkoutReturnPath } from "@/lib/customer-rules";
import LoginForm from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const checkoutPath = checkoutReturnPath(next);
  return <LoginForm returnTo={checkoutPath ?? (next === "account" ? "/account" : "/after-login")} checkoutPath={checkoutPath} />;
}
