import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString && process.env.NODE_ENV !== "production") {
  // Keep importing UI modules possible before local PostgreSQL has been configured.
}

const client = connectionString ? postgres(connectionString, { max: 5 }) : null;

export const db = client ? drizzle(client, { schema }) : null;
