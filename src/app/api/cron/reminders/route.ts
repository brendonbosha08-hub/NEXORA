import { timingSafeEqual } from "node:crypto";
import { runDailyReminders } from "@/server/reminders/reminders";

/** Called once a day by Vercel Cron (see vercel.json), which sends `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || secret.length < 32 || given.length !== want.length || !timingSafeEqual(given, want)) return new Response("Unauthorized", { status: 401 });
  const result = await runDailyReminders();
  console.log("[reminders] daily run", JSON.stringify(result));
  return Response.json(result);
}
