"use server";

import { headers } from "next/headers";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { rateLimit } from "@/server/platform/rate-limit";
import { audit } from "@/server/platform/audit";
import { saveSubscription, sendTestReminder, turnOff } from "./reminders";
import { pushConfig } from "./push";

const subSchema = z.object({
  endpoint: z.string().url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
});

export async function enableRemindersAction(subscription: unknown): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  if (!pushConfig()) return { ok: false, error: "Reminders aren't available right now." };
  const parsed = subSchema.safeParse(subscription);
  if (!parsed.success) return { ok: false, error: "This browser gave an unexpected reply. Please try again." };
  if (!(await rateLimit(`reminders:${user.id}`, 20, 3600))) return { ok: false, error: "Too many changes. Please try again later." };
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  await saveSubscription(user.id, { endpoint: parsed.data.endpoint, p256dh: parsed.data.keys.p256dh, auth: parsed.data.keys.auth }, ua);
  await audit("reminders.enabled", { actorUserId: user.id });
  refresh();
  return { ok: true };
}

export async function disableRemindersAction(): Promise<{ ok: boolean }> {
  const user = await requireUser();
  await turnOff(user.id);
  await audit("reminders.disabled", { actorUserId: user.id });
  refresh();
  return { ok: true };
}

export async function testReminderAction(): Promise<{ ok: boolean; error?: string }> {
  const user = await requireUser();
  if (!(await rateLimit(`reminders:test:${user.id}`, 5, 3600))) return { ok: false, error: "You've sent a few tests already. Try again later." };
  const sent = await sendTestReminder(user.id, user.displayName);
  return sent ? { ok: true } : { ok: false, error: "We couldn't reach this device. Turn reminders off and on again." };
}
