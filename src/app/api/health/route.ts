import { connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET() {
  await connection(); // run per request, never at build time
  try {
    const [row] = await sql`SELECT now() AS time, version() AS version`;
    return Response.json({ ok: true, db: row });
  } catch (err) {
    return Response.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
