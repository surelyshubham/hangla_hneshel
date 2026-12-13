import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db";
import { authUser, authSession, authAccount, authVerification, authRateLimit } from "@/db/auth-schema";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { emailConfigured,sendVerification } from "@/lib/brevo";
import { mayCreateSession } from "@/lib/customer-rules";

export function createAuth(allowSignUp = false) {
  if (!db) throw new Error("DATABASE_URL is not configured");
  const database=db;
  return betterAuth({
    database: drizzleAdapter(db, { provider: "pg", schema: { user: authUser, session: authSession, account: authAccount, verification: authVerification, rateLimit: authRateLimit } }),
    emailAndPassword: { enabled: true, disableSignUp: !allowSignUp && !emailConfigured(), minPasswordLength: 12, maxPasswordLength: 128, autoSignIn: false },
    hooks: allowSignUp ? undefined : {
      before: createAuthMiddleware(async context => {
        if (context.path === "/sign-up/email" && context.body?.acceptedTerms !== true) {
          throw new APIError("BAD_REQUEST", { code: "TERMS_REQUIRED", message: "Terms must be accepted" });
        }
      }),
    },
    emailVerification: !allowSignUp && emailConfigured() ? {sendOnSignUp:true,sendOnSignIn:true,sendVerificationEmail:async ({user,url})=>sendVerification(user.email,url)} : undefined,
    databaseHooks: {session:{create:{before:async (session)=>{const [identity]=await database.select({verified:authUser.emailVerified}).from(authUser).where(eq(authUser.id,session.userId)).limit(1);const [staff]=await database.select({role:users.role}).from(users).where(eq(users.authUserId,session.userId)).limit(1);return mayCreateSession(identity?.verified??false,staff?.role==="administrator"||staff?.role==="editor");}}}},
    rateLimit: { enabled: true, storage: "database", customRules: { "/sign-in/email": { window: 60, max: 5 }, "/sign-up/email": {window:60,max:5}, "/send-verification-email": {window:60,max:5} } },
    advanced: { ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for"] } },
    session: { expiresIn: 60 * 60 * 24, cookieCache: { enabled: false } },
  });
}

export const auth = createAuth();
