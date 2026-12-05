import "server-only";
import { PROVIDERS } from "@/server/integrations/catalog";
import { integrationStatus } from "@/server/integrations/registry";

/** True when the WhatsApp channel is switched on and fully configured. */
export function whatsappAvailable(env: Record<string, string | undefined> = process.env) {
  return integrationStatus(PROVIDERS.find((p) => p.id === "whatsapp_cloud")!, env).ready;
}

/** The business number learners message (non-secret, digits only), for wa.me links. Optional. */
export function whatsappDisplayNumber(env: Record<string, string | undefined> = process.env) {
  const n = (env.WHATSAPP_DISPLAY_NUMBER ?? "").replace(/[^\d]/g, "");
  return n.length >= 8 ? n : null;
}
