import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

let client: NeonQueryFunction<false, false> | undefined;

// Vercel's Neon integration sets DATABASE_URL automatically.
// Locally: `vercel env pull .env.local`.
export function sql(strings: TemplateStringsArray, ...values: unknown[]) {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Run `vercel env pull .env.local`.");
    client = neon(url);
  }
  return client(strings, ...values);
}
