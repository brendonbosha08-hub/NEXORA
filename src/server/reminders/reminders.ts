import "server-only";
import { and, eq, gte, inArray, isNull } from "drizzle-orm";
import { db } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { harareDay } from "@/lib/streak";
import { pushConfig, sendPush, type PushPayload } from "./push";

export const REMINDER_TIME = "about 5 pm";

/** A gentle nudge: never about streaks lost or falling behind (blueprint: no pressure-based engagement). */
export function reminderMessage(name: string, topic: string | null): PushPayload {
  return {
    title: "NEXORA",
    body: topic ? `Hi ${name}, a few minutes on ${topic} today? Your lesson is ready where you left off.` : `Hi ${name}, got a few minutes? Your next lesson is ready.`,
    url: "/dashboard",
  };
}

export async function getReminderState(userId: string) {
  const [pref] = await db.select().from(s.reminderPreferences).where(eq(s.reminderPreferences.userId, userId));
  const devices = await db.select({ id: s.pushSubscriptions.id }).from(s.pushSubscriptions).where(eq(s.pushSubscriptions.userId, userId));
  return { enabled: !!pref?.enabled, devices: devices.length, available: !!pushConfig(), publicKey: pushConfig()?.publicKey ?? null };
}

export async function saveSubscription(userId: string, sub: { endpoint: string; p256dh: string; auth: string }, userAgent: string | null) {
  await db
    .insert(s.pushSubscriptions)
    .values({ userId, ...sub, userAgent })
    .onConflictDoUpdate({ target: s.pushSubscriptions.endpoint, set: { userId, p256dh: sub.p256dh, auth: sub.auth, userAgent } });
  await db
    .insert(s.reminderPreferences)
    .values({ userId, enabled: true })
    .onConflictDoUpdate({ target: s.reminderPreferences.userId, set: { enabled: true, updatedAt: new Date() } });
}

export async function turnOff(userId: string) {
  await db
    .insert(s.reminderPreferences)
    .values({ userId, enabled: false })
    .onConflictDoUpdate({ target: s.reminderPreferences.userId, set: { enabled: false, updatedAt: new Date() } });
  // forget every device: a reminder the learner switched off must never arrive
  await db.delete(s.pushSubscriptions).where(eq(s.pushSubscriptions.userId, userId));
}

async function sendTo(userId: string, payload: PushPayload) {
  const subs = await db.select().from(s.pushSubscriptions).where(eq(s.pushSubscriptions.userId, userId));
  let sent = 0;
  for (const sub of subs) {
    const r = await sendPush(sub, payload);
    if (r === "gone") await db.delete(s.pushSubscriptions).where(eq(s.pushSubscriptions.id, sub.id));
    if (r === "sent") {
      sent++;
      await db.update(s.pushSubscriptions).set({ lastSentAt: new Date() }).where(eq(s.pushSubscriptions.id, sub.id));
    }
  }
  return sent;
}

export async function sendTestReminder(userId: string, name: string) {
  return sendTo(userId, { title: "NEXORA", body: `Reminders are on, ${name}. We'll send at most one a day, around 5 pm, and only if you haven't studied yet.`, url: "/settings" });
}

/**
 * The daily run (Vercel Cron). Reminds only learners who switched reminders on AND have not answered
 * anything yet today (Harare time). At most one reminder per learner per day.
 */
export async function runDailyReminders(now = new Date()) {
  if (!pushConfig()) return { skipped: "not configured" as const };
  const on = await db
    .select({ id: s.users.id, name: s.users.displayName })
    .from(s.reminderPreferences)
    .innerJoin(s.users, eq(s.users.id, s.reminderPreferences.userId))
    .where(and(eq(s.reminderPreferences.enabled, true), isNull(s.users.deletedAt)));
  if (!on.length) return { learners: 0, reminded: 0 };
  const today = harareDay(now);
  const since = new Date(now.getTime() - 36 * 3600_000);
  const recent = await db
    .select({ learnerId: s.assessmentAnswers.learnerId, at: s.assessmentAnswers.createdAt })
    .from(s.assessmentAnswers)
    .where(and(inArray(s.assessmentAnswers.learnerId, on.map((u) => u.id)), gte(s.assessmentAnswers.createdAt, since)));
  const studied = new Set(recent.filter((r) => harareDay(r.at) === today).map((r) => r.learnerId));
  let reminded = 0;
  for (const u of on) {
    if (studied.has(u.id)) continue;
    const [open] = await db
      .select({ title: s.topics.title })
      .from(s.learningSessions)
      .innerJoin(s.topics, eq(s.topics.id, s.learningSessions.topicId))
      .where(and(eq(s.learningSessions.learnerId, u.id), inArray(s.learningSessions.state, ["diagnosing", "teaching", "remediating", "practising", "verifying"])))
      .limit(1);
    if ((await sendTo(u.id, reminderMessage(u.name, open?.title ?? null))) > 0) reminded++;
  }
  return { learners: on.length, reminded };
}
