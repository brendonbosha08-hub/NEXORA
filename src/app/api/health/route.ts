import { connection } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";

export async function GET() {
  await connection(); // run per request, never at build time
  try {
    const res = await db.execute<{ topics: number; questions: number }>(
      sql`SELECT (SELECT count(*) FROM topics WHERE status = 'available')::int AS topics, (SELECT count(*) FROM questions)::int AS questions`,
    );
    return Response.json({ ok: true, db: "connected", content: res.rows[0] });
  } catch {
    return Response.json({ ok: false, db: "unavailable" }, { status: 503 });
  }
}
