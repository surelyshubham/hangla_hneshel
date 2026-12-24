import "server-only";
export class CashfreeRequestError extends Error {
  constructor(readonly status: number) {
    super(`Cashfree request failed (${status})`);
    this.name = "CashfreeRequestError";
  }
}
export type CashfreeEnvironment = "sandbox" | "production";

export function paymentEnvironment(): CashfreeEnvironment | null {
  const value = process.env.CASHFREE_ENV;
  return value === "sandbox" || value === "production" ? value : null;
}

export function cataloguePaymentEnvironment() {
  return process.env.CASHFREE_CATALOGUE_ENV === "production" ? "production" : paymentEnvironment();
}

export function popupPaymentEnvironment() {
  return process.env.CASHFREE_POPUP_ENV === "production" ? "production" : paymentEnvironment();
}

export function cashfreeCredentials(environment = paymentEnvironment()) {
  if (!environment || !process.env.BETTER_AUTH_URL) return null;
  const dedicatedCatalogue = environment === "production" && process.env.CASHFREE_CATALOGUE_ENV === "production";
  if (!dedicatedCatalogue && environment !== paymentEnvironment()) return null;
  const appId = dedicatedCatalogue ? process.env.CASHFREE_CATALOGUE_APP_ID : process.env.CASHFREE_APP_ID;
  const secretKey = dedicatedCatalogue ? process.env.CASHFREE_CATALOGUE_SECRET_KEY : process.env.CASHFREE_SECRET_KEY;
  return appId && secretKey ? { appId, secretKey } : null;
}

export function cashfreeCredentialsConfigured() {
  return Boolean(cashfreeCredentials());
}

export function cashfreeConfigured(environment = paymentEnvironment()) {
  return process.env.ENABLE_CASHFREE_CHECKOUT === "true" && Boolean(cashfreeCredentials(environment));
}

export function sandboxCheckoutTesters(environment = paymentEnvironment()) {
  if (environment !== "sandbox") return [];
  return (process.env.POPUP_SANDBOX_TEST_EMAILS ?? "").toLowerCase()
    .split(",").map(email => email.trim()).filter(Boolean);
}

export function cashfreeTesterAllowed(email: string, environment = paymentEnvironment()) {
  const testers = sandboxCheckoutTesters(environment);
  return testers.length === 0 || testers.includes(email.trim().toLowerCase());
}

export function productCheckoutConfigured(kind: "issue" | "plan" | "print_plan") {
  return cashfreeConfigured(cataloguePaymentEnvironment()) &&
    (kind === "issue" || process.env.ENABLE_CASHFREE_SUBSCRIPTIONS === "true");
}

export function printCheckoutEnabled() {
  return productCheckoutConfigured("print_plan") && Boolean(process.env.BETTER_AUTH_SECRET);
}

export function guestIssueCheckoutEnabled() {
  return process.env.ENABLE_GUEST_ISSUE_CHECKOUT === "true" &&
    Boolean(process.env.BETTER_AUTH_SECRET) && productCheckoutConfigured("issue");
}

export type ProductCheckoutAccess = "ready" | "sign-in" | "restricted" | "verify" | "closed";

export function productCheckoutAccess(kind: "issue" | "plan", reader?: { email: string; emailVerified: boolean }): ProductCheckoutAccess {
  if (!productCheckoutConfigured(kind)) return "closed";
  if (!reader) return "sign-in";
  if (kind === "issue" && !cashfreeTesterAllowed(reader.email, cataloguePaymentEnvironment())) return "restricted";
  return reader.emailVerified ? "ready" : "verify";
}

export async function cashfreeRequest(path:string,init:RequestInit={}, environment = paymentEnvironment()){
  const credentials = cashfreeCredentials(environment);
  if(!credentials)throw new Error("Cashfree is not configured");
  const base=environment==="production"?"https://api.cashfree.com/pg":"https://sandbox.cashfree.com/pg";
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  headers.set("x-api-version", "2025-01-01");
  headers.set("x-client-id", credentials.appId);
  headers.set("x-client-secret", credentials.secretKey);
  const response=await fetch(base+path,{...init,headers,cache:"no-store",redirect:"error"});
  if(!response.ok)throw new CashfreeRequestError(response.status);
  return response.json();
}
