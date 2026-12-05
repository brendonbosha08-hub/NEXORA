import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { attachDatabasePool } from "@vercel/functions";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { nexoraPool?: Pool };

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Locally: `vercel env pull .env.local` or use a local Postgres.");
  }
  const pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 10_000 });
  // Lets Vercel Fluid compute close idle connections before a function instance is suspended.
  attachDatabasePool(pool);
  return pool;
}

export const pool = globalForDb.nexoraPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.nexoraPool = pool;

export const db = drizzle(pool, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
