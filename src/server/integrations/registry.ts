import "server-only";
import { PROVIDERS, type ProviderDescriptor } from "./catalog";
import { createWhatsAppCloudChannel } from "./whatsapp/cloud-api";
import { IntegrationUnavailableError, type IntegrationKind, type IntegrationMode, type IntegrationStatus, type PortByKind } from "./ports";

type Env = Record<string, string | undefined>;
type Factory<K extends IntegrationKind> = (env: Env, mode: Exclude<IntegrationMode, "disabled">) => PortByKind[K];

/**
 * Adapter factories are registered here once an adapter is implemented against confirmed,
 * documented access. Only WhatsApp Cloud API is implemented; every other provider waits for access.
 */
const FACTORIES: { [id: string]: Factory<IntegrationKind> } = {
  whatsapp_cloud: (env, mode) =>
    createWhatsAppCloudChannel({
      accessToken: env.WHATSAPP_ACCESS_TOKEN!,
      appSecret: env.WHATSAPP_APP_SECRET,
      webhookUrlKey: mode === "sandbox" ? env.WHATSAPP_WEBHOOK_URL_KEY : undefined,
      phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID!,
      graphVersion: env.WHATSAPP_GRAPH_VERSION,
    }),
};

function readMode(p: ProviderDescriptor, env: Env): IntegrationMode {
  const v = (env[`${p.envPrefix}_MODE`] ?? "disabled").toLowerCase();
  return v === "sandbox" || v === "live" ? v : "disabled";
}

/** Status of one integration. Pure function of the descriptor and environment — testable. */
export function integrationStatus(p: ProviderDescriptor, env: Env = process.env): IntegrationStatus {
  const mode = readMode(p, env);
  const base = { id: p.id, kind: p.kind, mode };
  if (mode === "disabled") return { ...base, ready: false, reason: "disabled" };
  if (p.access !== "confirmed") return { ...base, ready: false, reason: `access not confirmed (${p.access})` };
  if (!p.implemented || !FACTORIES[p.id]) return { ...base, ready: false, reason: "no adapter implemented" };
  const missing = p.requiredEnv.filter((k) => !env[k]);
  for (const group of p.requiredOneOf ?? []) if (!group.some((k) => env[k])) missing.push(group.join(" or "));
  if (p.id === "whatsapp_cloud" && mode === "live" && !env.WHATSAPP_APP_SECRET) missing.push("WHATSAPP_APP_SECRET (required in live mode)");
  if (missing.length) return { ...base, ready: false, reason: `missing credentials: ${missing.join(", ")}` };
  if (mode === "live" && env.VERCEL_ENV && env.VERCEL_ENV !== "production")
    return { ...base, ready: false, reason: "live mode is only allowed in production" };
  return { ...base, ready: true };
}

export function allIntegrationStatuses(env: Env = process.env): IntegrationStatus[] {
  return PROVIDERS.map((p) => integrationStatus(p, env));
}

/** Returns a ready adapter of the requested kind, or null. Core features must handle null. */
export function getIntegration<K extends IntegrationKind>(kind: K, id?: string, env: Env = process.env): PortByKind[K] | null {
  const candidates = PROVIDERS.filter((p) => p.kind === kind && (!id || p.id === id));
  for (const p of candidates) {
    const s = integrationStatus(p, env);
    if (s.ready) return (FACTORIES[p.id] as Factory<K>)(env, s.mode as Exclude<IntegrationMode, "disabled">);
  }
  return null;
}

/** For code paths that cannot proceed without the integration (e.g. a payment checkout page). */
export function requireIntegration<K extends IntegrationKind>(kind: K, id: string, env: Env = process.env): PortByKind[K] {
  const adapter = getIntegration(kind, id, env);
  if (!adapter) {
    const p = PROVIDERS.find((x) => x.id === id);
    throw new IntegrationUnavailableError(id, p ? (integrationStatus(p, env).reason ?? "unavailable") : "unknown integration");
  }
  return adapter;
}
