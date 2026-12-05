import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { integrationEvents } from "@/server/db/schema";
import { getIntegration, integrationStatus } from "@/server/integrations/registry";
import { PROVIDERS } from "@/server/integrations/catalog";
import { InvalidSignatureError, type InboundMessage, type MessagingChannel } from "@/server/integrations/ports";
import { handleWhatsAppMessage } from "./conversation";

const PROVIDER = "whatsapp_cloud";

/** Webhook verification may run before every credential is in place, but never when the channel is disabled. */
export function whatsappVerifyAllowed(env: Record<string, string | undefined> = process.env) {
  const p = PROVIDERS.find((x) => x.id === PROVIDER)!;
  return integrationStatus(p, env).mode !== "disabled";
}

/** Records the event; returns false if this provider message id was already handled (webhooks are retried). */
async function claim(msg: InboundMessage) {
  const rows = await db
    .insert(integrationEvents)
    .values({ provider: PROVIDER, eventId: msg.providerMessageId, kind: `message:${msg.kind}` })
    .onConflictDoNothing()
    .returning({ id: integrationEvents.id });
  return rows.length > 0;
}

async function finish(msg: InboundMessage, status: "processed" | "failed", detail?: string) {
  await db
    .update(integrationEvents)
    .set({ status, detail: detail?.slice(0, 300) ?? null, processedAt: sql`now()` })
    .where(and(eq(integrationEvents.provider, PROVIDER), eq(integrationEvents.eventId, msg.providerMessageId)));
}

export async function handleInbound(channel: MessagingChannel, messages: InboundMessage[]) {
  for (const msg of messages) {
    if (!(await claim(msg))) continue;
    const to = msg.from ? { phone: msg.from } : { providerUserId: msg.fromProviderUserId };
    try {
      const replies = await handleWhatsAppMessage(msg);
      let i = 0;
      for (const r of replies) {
        const res = await channel.send({ to, text: r.text, quickReplies: r.quickReplies, messageKey: `${msg.providerMessageId}:${i++}`, purpose: "learning_turn" });
        if (!res.accepted) throw new Error(`send failed: ${res.error}`);
      }
      await finish(msg, "processed");
    } catch (e) {
      console.error("[whatsapp] processing failed", e instanceof Error ? e.message : e);
      await finish(msg, "failed", e instanceof Error ? e.message : "error");
      await channel
        .send({ to, text: "Sorry — something went wrong on our side. Please try again in a moment.", messageKey: `${msg.providerMessageId}:error`, purpose: "transactional" })
        .catch(() => undefined);
    }
  }
}

export async function processWhatsAppWebhook(rawBody: string, headers: Headers, requestUrl?: string): Promise<{ status: number }> {
  const channel = getIntegration("messaging", PROVIDER);
  if (!channel?.parseInbound) return { status: 503 };
  let messages: InboundMessage[];
  try {
    messages = channel.parseInbound(rawBody, headers, requestUrl);
  } catch (e) {
    if (e instanceof InvalidSignatureError) return { status: 401 };
    throw e;
  }
  await handleInbound(channel, messages);
  return { status: 200 };
}
