/**
 * Builds the expo sample class: simulated learners answer through the REAL learning engine.
 * Idempotent (skips when already built for this version). Run with the react-server condition so
 * server-only modules load:  tsx --conditions=react-server scripts/sample-class.ts
 */
async function main() {
  if (!process.env.DATABASE_URL) {
    console.log("[sample-class] No DATABASE_URL — skipping.");
    return;
  }
  const { ensureSampleClass } = await import("../src/server/classes/sample");
  const { pool } = await import("../src/server/db/client");
  const t = Date.now();
  try {
    await ensureSampleClass((m) => console.log(`[sample-class] ${m}`));
    console.log(`[sample-class] ready in ${Math.round((Date.now() - t) / 1000)}s`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  // the sample class is a demo aid: never block a deploy on it
  console.error("[sample-class] Failed (deploy continues):", err);
});
