import "server-only";
export class CashfreeRequestError extends Error {
  constructor(readonly status: number) {
    super(`Cashfree request failed (${status})`);
    this.name = "CashfreeRequestError";
  }
}
export function cashfreeCredentialsConfigured(){return Boolean(process.env.CASHFREE_APP_ID&&process.env.CASHFREE_SECRET_KEY) && ["sandbox","production"].includes(process.env.CASHFREE_ENV??"") && Boolean(process.env.BETTER_AUTH_URL);}
export function cashfreeConfigured(){return process.env.ENABLE_CASHFREE_CHECKOUT==="true" && cashfreeCredentialsConfigured();}

export function sandboxCheckoutTesters() {
  if (process.env.CASHFREE_ENV !== "sandbox") return [];
  return (process.env.POPUP_SANDBOX_TEST_EMAILS ?? "").toLowerCase()
    .split(",").map(email => email.trim()).filter(Boolean);
}

export function cashfreeTesterAllowed(email: string) {
  const testers = sandboxCheckoutTesters();
  return testers.length === 0 || testers.includes(email.trim().toLowerCase());
}

export function paymentEnvironment(): "sandbox" | "production" | null {
  const value = process.env.CASHFREE_ENV;
  return value === "sandbox" || value === "production" ? value : null;
}

export function productCheckoutConfigured(kind: "issue" | "plan" | "print_plan") {
  return cashfreeConfigured() && (kind === "issue" || process.env.ENABLE_CASHFREE_SUBSCRIPTIONS === "true");
}

export function printCheckoutEnabled() {
  return productCheckoutConfigured("print_plan") && Boolean(process.env.BETTER_AUTH_SECRET);
}

export function guestIssueCheckoutEnabled() {
  return process.env.ENABLE_GUEST_ISSUE_CHECKOUT === "true" && process.env.CASHFREE_ENV === "sandbox" &&
    Boolean(process.env.BETTER_AUTH_SECRET) && productCheckoutConfigured("issue");
}

export type ProductCheckoutAccess = "ready" | "sign-in" | "restricted" | "verify" | "closed";

export function productCheckoutAccess(kind: "issue" | "plan", reader?: { email: string; emailVerified: boolean }): ProductCheckoutAccess {
  if (!productCheckoutConfigured(kind)) return "closed";
  if (!reader) return "sign-in";
  if (kind === "issue" && !cashfreeTesterAllowed(reader.email)) return "restricted";
  return reader.emailVerified ? "ready" : "verify";
}

export async function cashfreeRequest(path:string,init:RequestInit={}){
  if(!cashfreeCredentialsConfigured())throw new Error("Cashfree is not configured");
  const base=process.env.CASHFREE_ENV==="production"?"https://api.cashfree.com/pg":"https://sandbox.cashfree.com/pg";
  const response=await fetch(base+path,{...init,headers:{"Content-Type":"application/json","x-api-version":"2025-01-01","x-client-id":process.env.CASHFREE_APP_ID!,"x-client-secret":process.env.CASHFREE_SECRET_KEY!,...init.headers},cache:"no-store"});
  if(!response.ok)throw new CashfreeRequestError(response.status);
  return response.json();
}
