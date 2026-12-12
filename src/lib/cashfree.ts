import "server-only";
export class CashfreeRequestError extends Error {
  constructor(readonly status: number) {
    super(`Cashfree request failed (${status})`);
    this.name = "CashfreeRequestError";
  }
}
export function cashfreeCredentialsConfigured(){return Boolean(process.env.CASHFREE_APP_ID&&process.env.CASHFREE_SECRET_KEY) && ["sandbox","production"].includes(process.env.CASHFREE_ENV??"") && Boolean(process.env.BETTER_AUTH_URL);}
export function cashfreeConfigured(){return process.env.ENABLE_CASHFREE_CHECKOUT==="true" && cashfreeCredentialsConfigured();}
export async function cashfreeRequest(path:string,init:RequestInit={}){
  if(!cashfreeCredentialsConfigured())throw new Error("Cashfree is not configured");
  const base=process.env.CASHFREE_ENV==="production"?"https://api.cashfree.com/pg":"https://sandbox.cashfree.com/pg";
  const response=await fetch(base+path,{...init,headers:{"Content-Type":"application/json","x-api-version":"2025-01-01","x-client-id":process.env.CASHFREE_APP_ID!,"x-client-secret":process.env.CASHFREE_SECRET_KEY!,...init.headers},cache:"no-store"});
  if(!response.ok)throw new CashfreeRequestError(response.status);
  return response.json();
}
