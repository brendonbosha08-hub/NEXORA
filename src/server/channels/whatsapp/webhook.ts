import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { integrationEvents, outboundMessages } from "@/server/db/schema";
import { getIntegration, integrationStatus } from "@/server/integrations/registry";
import { PROVIDERS } from "@/server/integrations/catalog";
import { InvalidSignatureError, type DeliveryStatus, type InboundMessage, type MessagingChannel, type OutboundMessage } from "@/server/integrations/ports";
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

const RANK = { accepted: 0, sent: 1, delivered: 2, read: 3, failed: 4 } as const;

async function recordSent(ids: string[] | undefined, msg: Pick<OutboundMessage, "messageKey" | "purpose">) {
  for (const id of ids ?? [])
    await db
      .insert(outboundMessages)
      .values({ providerMessageId: id, provider: PROVIDER, messageKey: msg.messageKey, purpose: msg.purpose })
      // a receipt can arrive before this insert: keep its status, fill in what we sent
      .onConflictDoUpdate({ target: outboundMessages.providerMessageId, set: { messageKey: msg.messageKey, purpose: msg.purpose } });
}

/** Applies delivery receipts; a receipt never moves a message backwards (e.g. "delivered" after "read"). */
export async function recordStatuses(statuses: DeliveryStatus[]) {
  for (const st of statuses) {
    const rank = RANK[st.status];
    await db
      .insert(outboundMessages)
      .values({ providerMessageId: st.providerMessageId, provider: PROVIDER, status: st.status, statusRank: rank, errorCode: st.errorCode ?? null, errorTitle: st.errorTitle ?? null, updatedAt: st.at })
      .onConflictDoUpdate({
        target: outboundMessages.providerMessageId,
        set: { status: st.status, statusRank: rank, errorCode: st.errorCode ?? null, errorTitle: st.errorTitle ?? null, updatedAt: st.at },
        setWhere: sql`${outboundMessages.statusRank} < ${rank}`,
      });
    if (st.status === "failed") console.error(`[whatsapp] delivery failed: code ${st.errorCode ?? "?"} ${st.errorTitle ?? ""}`.trim());
  }
}

export async function handleInbound(channel: MessagingChannel, messages: InboundMessage[]) {
  for (const msg of messages) {
    if (!(await claim(msg))) continue;
    const to = msg.from ? { phone: msg.from } : { providerUserId: msg.fromProviderUserId };
    try {
      const replies = await handleWhatsAppMessage(msg);
      let i = 0;
      for (const r of replies) {
        const out = { to, text: r.text, quickReplies: r.quickReplies, list: r.list, messageKey: `${msg.providerMessageId}:${i++}`, purpose: "learning_turn" as const };
        const res = await channel.send(out);
        if (!res.accepted) throw new Error(`send failed: ${res.error}`);
        await recordSent(res.providerMessageIds ?? (res.providerMessageId ? [res.providerMessageId] : []), out);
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
  if (channel.parseStatuses) {
    // the payload was authenticated by parseInbound above
    let json: unknown = null;
    try {
      json = JSON.parse(rawBody);
    } catch {}
    await recordStatuses(channel.parseStatuses(json));
  }
  return { status: 200 };
}
