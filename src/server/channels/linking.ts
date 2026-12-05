import "server-only";
import { createHmac, randomInt } from "node:crypto";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { db } from "@/server/db/client";
import { channelLinkCodes, channelLinks, consentRecords } from "@/server/db/schema";
import { audit } from "@/server/platform/audit";

/**
 * Linking a learner account to WhatsApp.
 * The learner creates a one-time code while signed in (Settings) and sends "LINK <code>" to NEXORA
 * on WhatsApp. A phone number alone never identifies or links an account, and NEXORA stores only
 * keyed hashes of WhatsApp identifiers — not the number itself.
 */

export const LINK_CODE_TTL_MINUTES = 15;
export const WHATSAPP_CONSENT_VERSION = "2026-12-whatsapp-pilot";
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0/O, 1/I/L

function hashKey() {
  const k = process.env.WHATSAPP_ID_HASH_KEY;
  if (!k || k.length < 32) throw new Error("WHATSAPP_ID_HASH_KEY is not configured");
  return k;
}

export function hashIdentifier(kind: "bsuid" | "phone" | "code", value: string) {
  const v = kind === "phone" ? value.replace(/[^\d]/g, "") : kind === "code" ? value.toUpperCase() : value;
  return createHmac("sha256", hashKey()).update(`${kind}:${v}`).digest("hex");
}

export function normaliseLinkCode(input: string) {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export type SenderIds = { phone?: string; bsuid?: string };

function senderHashes(s: SenderIds) {
  return { bsuidHash: s.bsuid ? hashIdentifier("bsuid", s.bsuid) : null, phoneHash: s.phone ? hashIdentifier("phone", s.phone) : null };
}

/** Creates a new code for a signed-in learner, replacing any unused ones. Returns the plain code once. */
export async function createLinkCode(userId: string, now = new Date()) {
  const code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  const expiresAt = new Date(now.getTime() + LINK_CODE_TTL_MINUTES * 60_000);
  await db.transaction(async (tx) => {
    await tx.delete(channelLinkCodes).where(and(eq(channelLinkCodes.userId, userId), isNull(channelLinkCodes.usedAt)));
    await tx.insert(channelLinkCodes).values({ codeHash: hashIdentifier("code", code), userId, expiresAt });
    await audit("whatsapp.link_code_created", { actorUserId: userId }, tx);
  });
  return { code, expiresAt };
}

/** The learner linked to this WhatsApp sender, if any. Refreshes the stored hashes when WhatsApp starts sharing a new identifier. */
export async function findLinkedUser(sender: SenderIds): Promise<string | null> {
  const h = senderHashes(sender);
  const conds = [h.bsuidHash ? eq(channelLinks.bsuidHash, h.bsuidHash) : null, h.phoneHash ? eq(channelLinks.phoneHash, h.phoneHash) : null].filter(
    (c) => c !== null,
  );
  if (!conds.length) return null;
  const [link] = await db.select().from(channelLinks).where(or(...conds)).limit(1);
  if (!link) return null;
  const patch: Partial<typeof channelLinks.$inferInsert> = { lastInboundAt: new Date() };
  if (h.bsuidHash && !link.bsuidHash) patch.bsuidHash = h.bsuidHash;
  if (h.phoneHash && !link.phoneHash) patch.phoneHash = h.phoneHash;
  await db.update(channelLinks).set(patch).where(eq(channelLinks.id, link.id));
  return link.userId;
}

export type LinkResult = { ok: true; userId: string } | { ok: false; reason: "invalid_or_expired" | "already_linked_elsewhere" };

/** Redeems a code sent from WhatsApp. Single use; replaces any earlier WhatsApp link of that learner. */
export async function redeemLinkCode(rawCode: string, sender: SenderIds, now = new Date()): Promise<LinkResult> {
  const code = normaliseLinkCode(rawCode);
  if (code.length !== 6) return { ok: false, reason: "invalid_or_expired" };
  const h = senderHashes(sender);
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(channelLinkCodes)
      .where(and(eq(channelLinkCodes.codeHash, hashIdentifier("code", code)), isNull(channelLinkCodes.usedAt), gt(channelLinkCodes.expiresAt, now)))
      .for("update");
    if (!row) return { ok: false, reason: "invalid_or_expired" } as const;

    // this WhatsApp identity may already belong to another learner
    const conds = [h.bsuidHash ? eq(channelLinks.bsuidHash, h.bsuidHash) : null, h.phoneHash ? eq(channelLinks.phoneHash, h.phoneHash) : null].filter(
      (c) => c !== null,
    );
    const [existing] = conds.length ? await tx.select().from(channelLinks).where(or(...conds)).limit(1) : [];
    if (existing && existing.userId !== row.userId) return { ok: false, reason: "already_linked_elsewhere" } as const;

    await tx.update(channelLinkCodes).set({ usedAt: now }).where(eq(channelLinkCodes.codeHash, row.codeHash));
    await tx.delete(channelLinks).where(eq(channelLinks.userId, row.userId));
    await tx.insert(channelLinks).values({ userId: row.userId, channel: "whatsapp", bsuidHash: h.bsuidHash, phoneHash: h.phoneHash, lastInboundAt: now });
    await tx.insert(consentRecords).values({ userId: row.userId, consentType: "whatsapp", version: WHATSAPP_CONSENT_VERSION, granted: true, grantedBy: "self" });
    await audit("whatsapp.linked", { actorUserId: row.userId }, tx);
    return { ok: true, userId: row.userId } as const;
  });
}

export async function unlinkWhatsApp(userId: string, by: "app" | "whatsapp") {
  await db.transaction(async (tx) => {
    await tx.delete(channelLinks).where(eq(channelLinks.userId, userId));
    await tx.delete(channelLinkCodes).where(eq(channelLinkCodes.userId, userId));
    await tx.insert(consentRecords).values({ userId, consentType: "whatsapp", version: WHATSAPP_CONSENT_VERSION, granted: false, grantedBy: "self" });
    await audit("whatsapp.unlinked", { actorUserId: userId, metadata: { by } }, tx);
  });
}

export async function getWhatsAppLink(userId: string) {
  const [link] = await db
    .select({ linkedAt: channelLinks.linkedAt, lastInboundAt: channelLinks.lastInboundAt })
    .from(channelLinks)
    .where(eq(channelLinks.userId, userId));
  return link ?? null;
}
