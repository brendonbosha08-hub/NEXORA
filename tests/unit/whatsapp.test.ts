import { describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import {
  buildWhatsAppBodies,
  createWhatsAppCloudChannel,
  parseWhatsAppPayload,
  parseWhatsAppStatuses,
  splitText,
  verifyMetaSignature,
  verifyUrlKey,
  WHATSAPP_LIMITS,
} from "@/server/integrations/whatsapp/cloud-api";
import { InvalidSignatureError } from "@/server/integrations/ports";
import { matchOption, toWhatsAppText } from "@/server/channels/whatsapp/render";
import { parseCommand } from "@/server/channels/whatsapp/conversation";

const SECRET = "test-app-secret";
const sign = (body: string, secret = SECRET) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

/** Payload shape from Meta's "Text messages webhook reference". */
function textPayload(text: string, opts: { from?: string; bsuid?: string; id?: string; pnid?: string } = {}) {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "102290129340398",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: "15550783881", phone_number_id: opts.pnid ?? "106540352242922" },
              contacts: [{ profile: { name: "Chipo" }, wa_id: opts.from, user_id: opts.bsuid }],
              messages: [
                {
                  ...(opts.from ? { from: opts.from } : {}),
                  ...(opts.bsuid ? { from_user_id: opts.bsuid } : {}),
                  id: opts.id ?? "wamid.A1",
                  timestamp: "1764930000",
                  type: "text",
                  text: { body: text },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

describe("Meta webhook signature", () => {
  it("accepts the correct HMAC-SHA256 of the raw body and rejects anything else", () => {
    const body = JSON.stringify(textPayload("hi"));
    expect(verifyMetaSignature(body, sign(body), SECRET)).toBe(true);
    expect(verifyMetaSignature(body + " ", sign(body), SECRET)).toBe(false);
    expect(verifyMetaSignature(body, sign(body, "other"), SECRET)).toBe(false);
    expect(verifyMetaSignature(body, null, SECRET)).toBe(false);
    expect(verifyMetaSignature(body, "sha256=zz", SECRET)).toBe(false);
    expect(verifyMetaSignature(body, sign(body), "")).toBe(false);
  });

  it("the adapter refuses unsigned payloads", () => {
    const ch = createWhatsAppCloudChannel({ accessToken: "t", appSecret: SECRET, phoneNumberId: "106540352242922" });
    const body = JSON.stringify(textPayload("hi", { from: "263771234567" }));
    expect(() => ch.parseInbound!(body, new Headers())).toThrow(InvalidSignatureError);
    expect(ch.parseInbound!(body, new Headers({ "x-hub-signature-256": sign(body) }))).toHaveLength(1);
  });
});

describe("sandbox URL-key fallback (no App Secret)", () => {
  const KEY = "u".repeat(48);
  const URL_OK = `https://nexora.example/api/whatsapp/webhook?k=${KEY}`;
  it("accepts only the exact key, and only keys of a safe length", () => {
    expect(verifyUrlKey(URL_OK, KEY)).toBe(true);
    expect(verifyUrlKey("https://nexora.example/api/whatsapp/webhook", KEY)).toBe(false);
    expect(verifyUrlKey(`https://nexora.example/api/whatsapp/webhook?k=${KEY}x`, KEY)).toBe(false);
    expect(verifyUrlKey("https://x/?k=short", "short")).toBe(false);
    expect(verifyUrlKey(URL_OK, undefined)).toBe(false);
  });

  it("the adapter uses the URL key only when no App Secret is configured", () => {
    const body = JSON.stringify(textPayload("hi", { from: "263771234567" }));
    const keyOnly = createWhatsAppCloudChannel({ accessToken: "t", webhookUrlKey: KEY, phoneNumberId: "106540352242922" });
    expect(keyOnly.parseInbound!(body, new Headers(), URL_OK)).toHaveLength(1);
    expect(() => keyOnly.parseInbound!(body, new Headers(), "https://nexora.example/api/whatsapp/webhook")).toThrow(InvalidSignatureError);
    // with an App Secret the signature is mandatory, even if the URL key is right
    const both = createWhatsAppCloudChannel({ accessToken: "t", appSecret: SECRET, webhookUrlKey: KEY, phoneNumberId: "106540352242922" });
    expect(() => both.parseInbound!(body, new Headers(), URL_OK)).toThrow(InvalidSignatureError);
    // neither configured → nothing is accepted
    const none = createWhatsAppCloudChannel({ accessToken: "t", phoneNumberId: "106540352242922" });
    expect(() => none.parseInbound!(body, new Headers({ "x-hub-signature-256": sign(body) }), URL_OK)).toThrow(InvalidSignatureError);
  });
});

describe("inbound payload parsing", () => {
  it("reads text messages with phone and business-scoped user id", () => {
    const [m] = parseWhatsAppPayload(textPayload("LINK ABC234", { from: "263771234567", bsuid: "ZW.1234567890" }));
    expect(m).toMatchObject({ kind: "text", text: "LINK ABC234", from: "263771234567", fromProviderUserId: "ZW.1234567890", providerMessageId: "wamid.A1" });
  });

  it("handles users whose phone number is hidden behind a username (BSUID only)", () => {
    const [m] = parseWhatsAppPayload(textPayload("hi", { bsuid: "ZW.99" }));
    expect(m.from).toBeUndefined();
    expect(m.fromProviderUserId).toBe("ZW.99");
  });

  it("reads reply-button taps", () => {
    const p = textPayload("x", { from: "263771234567" });
    p.entry[0].changes[0].value.messages[0] = {
      from: "263771234567",
      id: "wamid.B",
      timestamp: "1",
      type: "interactive",
      interactive: { type: "button_reply", button_reply: { id: "next", title: "Continue" } },
    } as never;
    expect(parseWhatsAppPayload(p)[0]).toMatchObject({ kind: "reply", replyId: "next", text: "Continue" });
  });

  it("ignores status receipts, other numbers and malformed payloads; marks media as unsupported", () => {
    const status = { object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { statuses: [{ id: "wamid.X", status: "delivered" }] } }] }] };
    expect(parseWhatsAppPayload(status)).toEqual([]);
    expect(parseWhatsAppPayload(textPayload("hi", { from: "2637", pnid: "999" }), "106540352242922")).toEqual([]);
    expect(parseWhatsAppPayload({ hello: "world" })).toEqual([]);
    const img = textPayload("", { from: "263771234567" });
    img.entry[0].changes[0].value.messages[0] = { from: "263771234567", id: "wamid.I", timestamp: "1", type: "image" } as never;
    expect(parseWhatsAppPayload(img)[0].kind).toBe("unsupported");
  });
});

describe("outbound messages", () => {
  it("sends to a phone number, or to a BSUID via `recipient` when no number is shared", () => {
    expect(buildWhatsAppBodies({ to: { phone: "263771234567" }, text: "hi", messageKey: "k", purpose: "learning_turn" })[0]).toMatchObject({
      messaging_product: "whatsapp",
      to: "263771234567",
      type: "text",
      text: { body: "hi" },
    });
    const b = buildWhatsAppBodies({ to: { providerUserId: "ZW.99" }, text: "hi", messageKey: "k", purpose: "learning_turn" })[0];
    expect(b).toMatchObject({ recipient: "ZW.99" });
    expect(b).not.toHaveProperty("to");
  });

  it("respects documented limits: ≤3 buttons, titles ≤20, interactive body ≤1024, text ≤4096", () => {
    const long = Array.from({ length: 60 }, (_, i) => `Paragraph ${i} `.repeat(12)).join("\n\n");
    const bodies = buildWhatsAppBodies({
      to: { phone: "263771234567" },
      text: long,
      quickReplies: [
        { id: "a", title: "A very long button title indeed" },
        { id: "b", title: "B" },
        { id: "c", title: "C" },
        { id: "d", title: "D" },
      ],
      messageKey: "k",
      purpose: "learning_turn",
    }) as { type: string; text?: { body: string }; interactive?: { body: { text: string }; action: { buttons: { reply: { title: string } }[] } } }[];
    const last = bodies.at(-1)!;
    expect(last.type).toBe("interactive");
    expect(last.interactive!.action.buttons).toHaveLength(3);
    expect(last.interactive!.action.buttons[0].reply.title.length).toBeLessThanOrEqual(WHATSAPP_LIMITS.buttonTitle);
    expect(last.interactive!.body.text.length).toBeLessThanOrEqual(WHATSAPP_LIMITS.interactiveBody);
    for (const b of bodies.slice(0, -1)) expect(b.text!.body.length).toBeLessThanOrEqual(WHATSAPP_LIMITS.text);
    expect(bodies.length).toBeGreaterThan(2);
  });

  it("splitText never loses content", () => {
    const t = "aaa bbb ccc\n\nddd eee\n\n" + "x".repeat(50);
    const parts = splitText(t, 20);
    expect(parts.every((p) => p.length <= 20)).toBe(true);
    expect(parts.join("").replace(/\s/g, "")).toBe(t.replace(/\s/g, ""));
  });

  it("calls the documented Graph API endpoint with a bearer token and reports errors without leaking it", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ messages: [{ id: "wamid.OUT" }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 131047, message: "Re-engagement message" } }), { status: 400 }));
    const ch = createWhatsAppCloudChannel({ accessToken: "EAA-secret-token", appSecret: SECRET, phoneNumberId: "106540352242922", graphVersion: "v27.0", fetchImpl });
    const ok = await ch.send({ to: { phone: "263771234567" }, text: "hi", messageKey: "k1", purpose: "learning_turn" });
    expect(ok).toMatchObject({ accepted: true, providerMessageId: "wamid.OUT" });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://graph.facebook.com/v27.0/106540352242922/messages");
    expect(init.headers.Authorization).toBe("Bearer EAA-secret-token");
    const bad = await ch.send({ to: { phone: "263771234567" }, text: "hi", messageKey: "k2", purpose: "learning_turn" });
    expect(bad.accepted).toBe(false);
    expect(bad.error).toContain("131047");
    expect(bad.error).not.toContain("EAA-secret-token");
  });
});

describe("WhatsApp rendering and commands", () => {
  it("turns content markup and maths into readable WhatsApp text", () => {
    expect(toWhatsAppText("**Newton** says $a = \\frac{F}{m}$")).toBe("*Newton* says a = F ÷ m");
    expect(toWhatsAppText("$a = \\frac{120 - 45}{50}$")).toBe("a = (120 - 45) ÷ 50");
    expect(toWhatsAppText("$F = 1\\,500 × 2$")).toBe("F = 1 500 × 2");
    expect(toWhatsAppText("- one\n- two")).toBe("• one\n• two");
    // \$ is currency, not maths
    expect(toWhatsAppText("Pays \\$20 for **\\$5** each: $4x = 20$")).toBe("Pays $20 for *$5* each: 4x = 20");
  });

  it("matches lettered answers loosely", () => {
    const opts = [
      { id: "1", label: "A", body: "It speeds up" },
      { id: "2", label: "B", body: "It stays at constant velocity" },
    ];
    expect(matchOption("b", opts)).toBe("2");
    expect(matchOption(" B. ", opts)).toBe("2");
    expect(matchOption("a)", opts)).toBe("1");
    expect(matchOption("it speeds up", opts)).toBe("1");
    expect(matchOption("C", opts)).toBeNull();
  });

  it("parses commands and buttons, leaving everything else as an answer", () => {
    expect(parseCommand({ text: "LINK abc234" })).toEqual({ cmd: "link", arg: "abc234" });
    expect(parseCommand({ text: "Hi!" }).cmd).toBe("help");
    expect(parseCommand({ text: "next" }).cmd).toBe("next");
    expect(parseCommand({ text: "Continue", replyId: "next" }).cmd).toBe("next");
    expect(parseCommand({ text: "PROGRESS" }).cmd).toBe("progress");
    expect(parseCommand({ text: "B" }).cmd).toBeNull();
    expect(parseCommand({ text: "2.5 m/s²" }).cmd).toBeNull();
  });
});

describe("WhatsApp menus and receipts", () => {
  it("builds a list message within Meta's limits", () => {
    const rows = Array.from({ length: 14 }, (_, i) => ({ id: `topic:${i}`, title: `A very long topic title number ${i}`, description: "x".repeat(100) }));
    const [body] = buildWhatsAppBodies({
      to: { phone: "263771234567" },
      text: "Pick one",
      messageKey: "k",
      purpose: "learning_turn",
      list: { button: "Choose a topic please", sections: [{ title: "Do", rows: rows.slice(0, 4) }, { title: "Mathematics and more", rows: rows.slice(4) }] },
    }) as { type: string; interactive: { type: string; action: { button: string; sections: { title: string; rows: { title: string; description?: string }[] }[] } } }[];
    expect(body.type).toBe("interactive");
    expect(body.interactive.type).toBe("list");
    const a = body.interactive.action;
    expect(a.button.length).toBeLessThanOrEqual(WHATSAPP_LIMITS.listButton);
    const all = a.sections.flatMap((x) => x.rows);
    expect(all).toHaveLength(10);
    expect(all.every((r) => r.title.length <= 24 && (r.description ?? "").length <= 72)).toBe(true);
    expect(a.sections.every((x) => x.title.length <= 24)).toBe(true);
  });

  it("parses delivery receipts, including failures", () => {
    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "1",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { phone_number_id: "PNID" },
                statuses: [
                  { id: "wamid.A", status: "delivered", timestamp: "1764950400", recipient_id: "263771234567" },
                  { id: "wamid.B", status: "failed", timestamp: "1764950401", errors: [{ code: 131026, title: "Message undeliverable" }] },
                  { id: "wamid.C", status: "deleted" },
                ],
              },
            },
          ],
        },
      ],
    };
    const st = parseWhatsAppStatuses(payload, "PNID");
    expect(st).toHaveLength(2);
    expect(st[0]).toMatchObject({ providerMessageId: "wamid.A", status: "delivered" });
    expect(st[1]).toMatchObject({ status: "failed", errorCode: 131026 });
    expect(parseWhatsAppStatuses(payload, "OTHER")).toHaveLength(0);
    // a receipt is not a learner message
    expect(parseWhatsAppPayload(payload)).toHaveLength(0);
  });

  it("understands menu, language and topic commands", () => {
    expect(parseCommand({ text: "Menu" })).toEqual({ cmd: "menu" });
    expect(parseCommand({ text: "ndebele" })).toEqual({ cmd: "language", arg: "nd" });
    expect(parseCommand({ text: "Shona", replyId: "lang:sn" })).toEqual({ cmd: "language", arg: "sn" });
    const id = "0b9a1c2e-1111-4222-8333-444455556666";
    expect(parseCommand({ text: "Linear equations", replyId: `topic:${id}` })).toEqual({ cmd: "topic", arg: id });
    expect(parseCommand({ text: "x", replyId: "topic:not-a-uuid" }).cmd).toBe(null);
    expect(parseCommand({ text: "revise" })).toEqual({ cmd: "practise" });
  });
});
