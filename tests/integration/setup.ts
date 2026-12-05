import { execSync } from "node:child_process";

export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://postgres@localhost:5433/nexora_test";
  process.env.DATABASE_URL = url;
  execSync("npx tsx scripts/migrate.ts && npx tsx scripts/seed.ts", { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
}
