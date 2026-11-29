import "server-only";
import { db } from "@/db";

export function getDatabase() {
  if (!db) throw new Error("DATABASE_URL is not configured");
  return db;
}
