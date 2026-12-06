import "server-only";
import { sendNotification, WebPushError } from "web-push";

/**
 * Web Push (the W3C Push API with VAPID). The private key never leaves the server; the public key
 * is handed to the browser so its push service can check our messages really come from NEXORA.
 * Reminders switch off by themselves when the keys are not configured.
 */
export function pushConfig(env: Record<string, string | undefined> = process.env) {
  const publicKey = env.VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey || env.REMINDERS_ENABLED === "false") return null;
  return { publicKey, privateKey, subject: env.VAPID_SUBJECT || "https://nexora-three-delta-37.vercel.app" };
}

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type PushPayload = { title: string; body: string; url: string };

/** Sends one notification. Returns "gone" when the browser has dropped the subscription. */
export async function sendPush(target: PushTarget, payload: PushPayload): Promise<"sent" | "gone" | "failed"> {
  const cfg = pushConfig();
  if (!cfg) return "failed";
  try {
    await sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify(payload),
      { vapidDetails: { subject: cfg.subject, publicKey: cfg.publicKey, privateKey: cfg.privateKey }, TTL: 6 * 3600, urgency: "normal", topic: "daily-reminder" },
    );
    return "sent";
  } catch (e) {
    if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) return "gone";
    console.error("[reminders] push failed", e instanceof WebPushError ? e.statusCode : e instanceof Error ? e.message : e);
    return "failed";
  }
}
