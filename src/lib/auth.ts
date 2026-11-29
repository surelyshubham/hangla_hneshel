import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import { authUser, authSession, authAccount, authVerification, authRateLimit } from "@/db/auth-schema";

export function createAuth(allowSignUp = false) {
  if (!db) throw new Error("DATABASE_URL is not configured");
  return betterAuth({
    database: drizzleAdapter(db, { provider: "pg", schema: { user: authUser, session: authSession, account: authAccount, verification: authVerification, rateLimit: authRateLimit } }),
    emailAndPassword: { enabled: true, disableSignUp: !allowSignUp, minPasswordLength: 12, maxPasswordLength: 128, autoSignIn: false },
    rateLimit: { enabled: true, storage: "database", customRules: { "/sign-in/email": { window: 60, max: 5 } } },
    advanced: { ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for"] } },
    session: { expiresIn: 60 * 60 * 24, cookieCache: { enabled: false } },
  });
}

export const auth = createAuth();
