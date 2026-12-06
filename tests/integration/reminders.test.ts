import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";

const sent: { endpoint: string; body: string }[] = [];
vi.mock("@/server/reminders/push", () => ({
  pushConfig: () => ({ publicKey: "pub", privateKey: "priv", subject: "https://example.test" }),
  sendPush: async (t: { endpoint: string }, p: { body: string }) => {
    sent.push({ endpoint: t.endpoint, body: p.body });
    return t.endpoint.includes("gone") ? "gone" : "sent";
  },
}));

import { db, pool } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { getReminderState, reminderMessage, runDailyReminders, saveSubscription, turnOff } from "@/server/reminders/reminders";

afterAll(async () => {
  await pool.end();
});

async function learner(name: string) {
  const [u] = await db.insert(s.users).values({ username: `rem_${randomUUID().slice(0, 8)}`, displayName: name, passwordHash: "x" }).returning();
  await db.insert(s.learnerProfiles).values({ userId: u.id, ageBand: "16-17", onboardingCompletedAt: new Date() });
  return u.id;
}
const sub = (tag: string) => ({ endpoint: `https://push.example.test/${tag}/${randomUUID()}`, p256dh: "p".repeat(20), auth: "a".repeat(10) });

let off: string, on: string, studied: string, goneUser: string;
beforeAll(async () => {
  // only learners created here matter: switch everyone else's reminders off
  await db.update(s.reminderPreferences).set({ enabled: false });
  off = await learner("Off");
  on = await learner("Tendai");
  studied = await learner("Studied");
  goneUser = await learner("Gone");
});

describe("study reminders", () => {
  it("are off by default and only reach learners who opted in and haven't studied today", async () => {
    expect((await getReminderState(off)).enabled).toBe(false);
    await saveSubscription(on, sub("on"), "test");
    await saveSubscription(studied, sub("studied"), "test");
    await saveSubscription(goneUser, sub("gone"), "test");
    expect(await getReminderState(on)).toMatchObject({ enabled: true, devices: 1 });

    // "studied" answered a question today
    const [topic] = await db.select().from(s.topics).where(eq(s.topics.code, "PHYS.FM.N2L"));
    const { startSession, submitAnswer } = await import("@/server/learning/engine");
    const sid = await startSession(studied, topic.id);
    const [sess] = await db.select().from(s.learningSessions).where(eq(s.learningSessions.id, sid));
    const [opt] = await db.select().from(s.questionOptions).where(eq(s.questionOptions.questionId, sess.data.currentQuestionId!));
    await submitAnswer(studied, sid, { questionId: sess.data.currentQuestionId!, clientAnswerId: randomUUID(), optionId: opt.id });

    sent.length = 0;
    const r = await runDailyReminders();
    expect(r).toMatchObject({ learners: 3, reminded: 1 });
    expect(sent.map((x) => x.endpoint.split("/")[3]).sort()).toEqual(["gone", "on"]);
    expect(sent.find((x) => x.endpoint.includes("/on/"))!.body).toMatch(/^Hi Tendai/);
    // a subscription the browser dropped is forgotten
    expect(await db.select().from(s.pushSubscriptions).where(eq(s.pushSubscriptions.userId, goneUser))).toHaveLength(0);
  });

  it("turning off forgets every device, so nothing more is sent", async () => {
    await turnOff(on);
    expect(await getReminderState(on)).toMatchObject({ enabled: false, devices: 0 });
    sent.length = 0;
    await runDailyReminders();
    expect(sent.some((x) => x.endpoint.includes("/on/"))).toBe(false);
  });

  it("uses gentle wording, never pressure", () => {
    const m = reminderMessage("Rudo", "Linear equations");
    expect(m.body).not.toMatch(/streak|lose|lost|behind|miss|hurry|last chance/i);
    expect(m.url).toBe("/dashboard");
  });
});
