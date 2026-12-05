"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/server/auth/session";
import { rateLimit } from "@/server/platform/rate-limit";
import { createLinkCode, unlinkWhatsApp } from "./linking";
import { whatsappAvailable } from "./status";

export type LinkCodeState = { code?: string; expiresAt?: string; error?: string } | undefined;

export async function createLinkCodeAction(_prev: LinkCodeState, formData: FormData): Promise<LinkCodeState> {
  const user = await requireUser();
  if (!whatsappAvailable()) return { error: "WhatsApp is not available right now." };
  if (formData.get("consent") !== "on") return { error: "Please confirm you agree to use NEXORA on WhatsApp." };
  if (!(await rateLimit(`wa:code:${user.id}`, 6, 3600))) return { error: "Too many codes requested. Please try again in an hour." };
  const { code, expiresAt } = await createLinkCode(user.id);
  return { code, expiresAt: expiresAt.toISOString() };
}

export async function unlinkWhatsAppAction() {
  const user = await requireUser();
  await unlinkWhatsApp(user.id, "app");
  refresh();
}
