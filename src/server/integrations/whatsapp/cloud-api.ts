import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { InvalidSignatureError, type DeliveryStatus, type InboundMessage, type MessagingChannel, type OutboundMessage, type SendResult } from "../ports";

/**
 * Meta WhatsApp Cloud API adapter — written against Meta's official documentation:
 *  - Send:     POST https://graph.facebook.com/<API_VERSION>/<PHONE_NUMBER_ID>/messages (Bearer token)
 *              text body ≤ 4096 chars; interactive "button" ≤ 3 reply buttons, title ≤ 20, id ≤ 256,
 *              body ≤ 1024. Recipient is `to` (phone) or `recipient` (business-scoped user ID).
 *  - Webhooks: X-Hub-Signature-256 = "sha256=" + HMAC-SHA256(raw body, App Secret). Sandbox-only
 *              fallback: a secret key in the callback URL set via the Subscribed Apps API override.
 *              Senders are identified by `from_user_id` (BSUID, always present) and `from` (phone,
 *              omitted when the user has a username).
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/text-messages
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-reply-buttons-messages
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids
 *  - Menus:    interactive "list" message: button label ≤ 20, ≤ 10 rows in all, row title ≤ 24,
 *              row description ≤ 72, row id ≤ 200, section title ≤ 24.
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-list-messages
 *  - Receipts: webhook `statuses[]` (sent / delivered / read / failed, with `errors[]` when failed).
 * https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/status
 */

export const WHATSAPP_LIMITS = {
  text: 4096,
  interactiveBody: 1024,
  buttons: 3,
  buttonTitle: 20,
  buttonId: 256,
  listButton: 20,
  listRows: 10,
  rowTitle: 24,
  rowDescription: 72,
  rowId: 200,
  sectionTitle: 24,
} as const;
const DEFAULT_GRAPH_VERSION = "v27.0";

export type WhatsAppConfig = {
  accessToken: string;
  /** Meta App Secret: webhooks must carry a valid X-Hub-Signature-256 when this is set */
  appSecret?: string;
  /**
   * Sandbox-only fallback when the App Secret is unavailable: the callback URL registered with Meta
   * carries ?k=<key>, and requests without that key are refused. Ignored when appSecret is set.
   */
  webhookUrlKey?: string;
  phoneNumberId: string;
  graphVersion?: string;
  fetchImpl?: typeof fetch;
};

/** Constant-time check of Meta's X-Hub-Signature-256 header against the raw request body. */
export function verifyMetaSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=") || !appSecret) return false;
  const given = Buffer.from(header.slice(7), "hex");
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest();
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const messageSchema = z.object({
  id: z.string().min(1).max(256),
  from: z.string().max(32).optional(),
  from_user_id: z.string().max(160).optional(),
  timestamp: z.string().optional(),
  type: z.string(),
  text: z.object({ body: z.string().max(4096) }).optional(),
  interactive: z
    .object({
      type: z.string(),
      button_reply: z.object({ id: z.string().max(256), title: z.string().max(40) }).optional(),
      list_reply: z.object({ id: z.string().max(256), title: z.string().max(72) }).optional(),
    })
    .optional(),
  button: z.object({ text: z.string().max(256), payload: z.string().max(256).optional() }).optional(),
});

const payloadSchema = z.object({
  object: z.string(),
  entry: z
    .array(
      z.object({
        changes: z.array(
          z.object({
            field: z.string(),
            value: z.object({ metadata: z.object({ phone_number_id: z.string() }).partial().optional(), messages: z.array(z.unknown()).optional() }).passthrough(),
          }),
        ),
      }),
    )
    .default([]),
});

/** Constant-time check of the ?k= key in the callback URL (sandbox fallback). */
export function verifyUrlKey(requestUrl: string | undefined, key: string | undefined): boolean {
  if (!requestUrl || !key || key.length < 32) return false;
  let given: string;
  try {
    given = new URL(requestUrl).searchParams.get("k") ?? "";
  } catch {
    return false;
  }
  const a = Buffer.from(given);
  const b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Normalises a verified webhook payload into inbound messages. Status receipts and other fields are skipped. */
export function parseWhatsAppPayload(json: unknown, expectPhoneNumberId?: string): InboundMessage[] {
  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success || parsed.data.object !== "whatsapp_business_account") return [];
  const out: InboundMessage[] = [];
  for (const entry of parsed.data.entry)
    for (const change of entry.changes) {
      if (change.field !== "messages") continue;
      const pnid = change.value.metadata?.phone_number_id;
      if (expectPhoneNumberId && pnid && pnid !== expectPhoneNumberId) continue;
      for (const raw of change.value.messages ?? []) {
        const m = messageSchema.safeParse(raw);
        if (!m.success || (!m.data.from && !m.data.from_user_id)) continue;
        const d = m.data;
        const base = {
          channel: "whatsapp" as const,
          providerMessageId: d.id,
          from: d.from,
          fromProviderUserId: d.from_user_id,
          receivedAt: d.timestamp ? new Date(Number(d.timestamp) * 1000) : new Date(),
        };
        const reply = d.interactive?.button_reply ?? d.interactive?.list_reply;
        if (d.type === "text" && d.text) out.push({ ...base, kind: "text", text: d.text.body });
        else if (d.type === "interactive" && reply) out.push({ ...base, kind: "reply", text: reply.title, replyId: reply.id });
        else if (d.type === "button" && d.button) out.push({ ...base, kind: "reply", text: d.button.text, replyId: d.button.payload });
        else out.push({ ...base, kind: "unsupported", text: "" });
      }
    }
  return out;
}

const statusSchema = z.object({
  id: z.string().min(1).max(256),
  status: z.enum(["sent", "delivered", "read", "failed"]),
  timestamp: z.string().optional(),
  errors: z.array(z.object({ code: z.number().optional(), title: z.string().max(300).optional() })).optional(),
});

/** Delivery receipts (`statuses`) in a verified payload. Unknown status values (e.g. "deleted") are skipped. */
export function parseWhatsAppStatuses(json: unknown, expectPhoneNumberId?: string): DeliveryStatus[] {
  const parsed = payloadSchema.safeParse(json);
  if (!parsed.success || parsed.data.object !== "whatsapp_business_account") return [];
  const out: DeliveryStatus[] = [];
  for (const entry of parsed.data.entry)
    for (const change of entry.changes) {
      if (change.field !== "messages") continue;
      const pnid = change.value.metadata?.phone_number_id;
      if (expectPhoneNumberId && pnid && pnid !== expectPhoneNumberId) continue;
      const list = Array.isArray(change.value.statuses) ? change.value.statuses : [];
      for (const raw of list) {
        const st = statusSchema.safeParse(raw);
        if (!st.success) continue;
        const err = st.data.errors?.[0];
        out.push({
          providerMessageId: st.data.id,
          status: st.data.status,
          at: st.data.timestamp ? new Date(Number(st.data.timestamp) * 1000) : new Date(),
          errorCode: err?.code,
          errorTitle: err?.title,
        });
      }
    }
  return out;
}

/** Splits long text on paragraph/line boundaries so each part fits the channel limit. */
export function splitText(text: string, max: number): string[] {
  const parts: string[] = [];
  let cur = "";
  for (const para of text.split(/\n\n/)) {
    const piece = cur ? `${cur}\n\n${para}` : para;
    if (piece.length <= max) {
      cur = piece;
      continue;
    }
    if (cur) parts.push(cur);
    let rest = para;
    while (rest.length > max) {
      const cut = rest.lastIndexOf("\n", max) > max / 2 ? rest.lastIndexOf("\n", max) : rest.lastIndexOf(" ", max) > max / 2 ? rest.lastIndexOf(" ", max) : max;
      parts.push(rest.slice(0, cut).trimEnd());
      rest = rest.slice(cut).trimStart();
    }
    cur = rest;
  }
  if (cur) parts.push(cur);
  return parts;
}

/** Builds the Graph API request bodies for one outbound message (exported for tests). */
export function buildWhatsAppBodies(msg: OutboundMessage): Record<string, unknown>[] {
  const target = msg.to.phone ? { to: msg.to.phone } : msg.to.providerUserId ? { recipient: msg.to.providerUserId } : null;
  if (!target) throw new Error("WhatsApp message has no recipient");
  const base = { messaging_product: "whatsapp", recipient_type: "individual", ...target };
  if (msg.list) {
    const L = WHATSAPP_LIMITS;
    let left: number = L.listRows;
    const sections = msg.list.sections
      .map((sec) => {
        const rows = sec.rows.slice(0, Math.max(0, left)).map((r) => ({
          id: r.id.slice(0, L.rowId),
          title: r.title.slice(0, L.rowTitle),
          ...(r.description ? { description: r.description.slice(0, L.rowDescription) } : {}),
        }));
        left -= rows.length;
        return { title: sec.title.slice(0, L.sectionTitle), rows };
      })
      .filter((sec) => sec.rows.length);
    const parts = splitText(msg.text, L.text);
    let last = parts.pop() ?? "";
    if (last.length > L.interactiveBody) {
      parts.push(last);
      last = "Choose an option:";
    }
    return [
      ...parts.map((body) => ({ ...base, type: "text", text: { preview_url: false, body } })),
      { ...base, type: "interactive", interactive: { type: "list", body: { text: last }, action: { button: msg.list.button.slice(0, L.listButton), sections } } },
    ];
  }
  const buttons = (msg.quickReplies ?? []).slice(0, WHATSAPP_LIMITS.buttons).map((b) => ({
    type: "reply",
    reply: { id: b.id.slice(0, WHATSAPP_LIMITS.buttonId), title: b.title.slice(0, WHATSAPP_LIMITS.buttonTitle) },
  }));
  if (!buttons.length)
    return splitText(msg.text, WHATSAPP_LIMITS.text).map((body) => ({ ...base, type: "text", text: { preview_url: false, body } }));
  // interactive bodies are capped at 1024: send the long part as text, then the buttons with the tail
  const parts = splitText(msg.text, WHATSAPP_LIMITS.text);
  let last = parts.pop() ?? "";
  if (last.length > WHATSAPP_LIMITS.interactiveBody) {
    parts.push(last);
    last = "Choose an option:";
  }
  return [
    ...parts.map((body) => ({ ...base, type: "text", text: { preview_url: false, body } })),
    { ...base, type: "interactive", interactive: { type: "button", body: { text: last }, action: { buttons } } },
  ];
}

export function createWhatsAppCloudChannel(cfg: WhatsAppConfig): MessagingChannel {
  const version = cfg.graphVersion || DEFAULT_GRAPH_VERSION;
  const doFetch = cfg.fetchImpl ?? fetch;
  const url = `https://graph.facebook.com/${encodeURIComponent(version)}/${encodeURIComponent(cfg.phoneNumberId)}/messages`;

  return {
    id: "whatsapp_cloud",
    channel: "whatsapp",
    maxTextLength: WHATSAPP_LIMITS.text,

    async send(msg: OutboundMessage): Promise<SendResult> {
      const ids: string[] = [];
      for (const body of buildWhatsAppBodies(msg)) {
        const res = await doFetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.accessToken}` },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(10_000),
        });
        const json = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { code?: number; message?: string } };
        if (!res.ok) {
          // never echo the token; Meta's error message does not contain it
          return { messageKey: msg.messageKey, accepted: false, error: `HTTP ${res.status}${json.error?.code ? ` code ${json.error.code}` : ""}: ${json.error?.message ?? "request failed"}`.slice(0, 300) };
        }
        if (json.messages?.[0]?.id) ids.push(json.messages[0].id);
      }
      return { messageKey: msg.messageKey, accepted: true, providerMessageId: ids.at(-1), providerMessageIds: ids };
    },

    parseInbound(rawBody: string, headers: Headers, requestUrl?: string): InboundMessage[] {
      const authentic = cfg.appSecret
        ? verifyMetaSignature(rawBody, headers.get("x-hub-signature-256"), cfg.appSecret)
        : verifyUrlKey(requestUrl, cfg.webhookUrlKey);
      if (!authentic) throw new InvalidSignatureError("whatsapp_cloud");
      let json: unknown;
      try {
        json = JSON.parse(rawBody);
      } catch {
        return [];
      }
      return parseWhatsAppPayload(json, cfg.phoneNumberId);
    },

    parseStatuses(json: unknown): DeliveryStatus[] {
      return parseWhatsAppStatuses(json, cfg.phoneNumberId);
    },
  };
}
