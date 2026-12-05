import { timingSafeEqual } from "node:crypto";
import { processWhatsAppWebhook, whatsappVerifyAllowed } from "@/server/channels/whatsapp/webhook";

/**
 * Meta WhatsApp Cloud API webhook.
 * GET  — subscription verification (hub.mode / hub.verify_token / hub.challenge).
 * POST — inbound messages, signed with X-Hub-Signature-256 (verified before anything is read).
 */

export async function GET(req: Request) {
  const url = new URL(req.url);
  const expected = process.env.WHATSAPP_VERIFY_TOKEN ?? "";
  const given = url.searchParams.get("hub.verify_token") ?? "";
  const ok =
    whatsappVerifyAllowed() &&
    url.searchParams.get("hub.mode") === "subscribe" &&
    expected.length > 0 &&
    given.length === expected.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) return new Response("Forbidden", { status: 403 });
  return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
}

export async function POST(req: Request) {
  const raw = await req.text();
  const { status } = await processWhatsAppWebhook(raw, req.headers, req.url);
  return new Response(status === 200 ? "OK" : "", { status });
}
