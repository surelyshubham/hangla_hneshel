import { loadEnvConfig } from "@next/env";
import { emitKeypressEvents } from "node:readline";
loadEnvConfig(process.cwd());

async function passwordPrompt(label: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error("Run this command in an interactive terminal.");
  process.stdout.write(label);
  emitKeypressEvents(process.stdin);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise((resolve, reject) => {
    let value = "";
    const finish = () => { process.stdin.removeListener("keypress", onKey); process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write("\n"); };
    const onKey = (str: string, key: { name?: string; ctrl?: boolean }) => {
      if (key.ctrl && key.name === "c") { finish(); reject(new Error("Cancelled")); }
      else if (key.name === "return" || key.name === "enter") { finish(); resolve(value); }
      else if (key.name === "backspace") value = value.slice(0, -1);
      else if (str && !key.ctrl && str.length === 1) value += str;
    };
    process.stdin.on("keypress", onKey);
  });
}

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Usage: npm run admin:create -- email@example.com");
  const password = await passwordPrompt("Choose a password (at least 12 characters; input hidden): ");
  const confirmation = await passwordPrompt("Repeat password: ");
  if (password.length < 12 || password.length > 128 || password !== confirmation) throw new Error("Passwords must match and contain 12–128 characters.");
  const { eq } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  const { users } = await import("../src/db/schema");
  const { authUser } = await import("../src/db/auth-schema");
  const { createAuth } = await import("../src/lib/auth");
  if (!db) throw new Error("DATABASE_URL is not configured.");
  const existingIdentity = await db.select({ id: authUser.id }).from(authUser).where(eq(authUser.email, email)).limit(1);
  const existingRole = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existingIdentity.length || existingRole.length) throw new Error("An account or role already exists for that email; no changes were made.");
  const created = await createAuth(true).api.signUpEmail({ body: { name: "হ্যাংলা প্রশাসক", email, password } });
  try {
    await db.insert(users).values({ email, displayName: "হ্যাংলা প্রশাসক", role: "administrator", authUserId: created.user.id });
  } catch (error) {
    await db.delete(authUser).where(eq(authUser.id, created.user.id));
    throw error;
  }
  console.log("Administrator created. You can now sign in.");
}
main().then(() => process.exit(0)).catch(() => { console.error("Administrator setup did not complete. Check that the email is new and the database is reachable; no existing roles are changed."); process.exit(1); });
