import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, pool } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { createDemoAccount, deleteExpiredDemos } from "@/server/classes/demo";
import { getClassInsights, teacherClasses } from "@/server/classes/insights";
import { sampleClassId } from "@/server/classes/sample";
import { startSession, submitAnswer } from "@/server/learning/engine";

afterAll(async () => {
  await pool.end();
});

describe("demo accounts and the teacher view", () => {
  it("a demo learner's misconception shows up in the sample class teacher view, and only for its teachers", async () => {
    const learner = await createDemoAccount("learner");
    const teacher = await createDemoAccount("teacher");
    const [lu] = await db.select().from(s.users).where(eq(s.users.id, learner));
    expect(lu.accountKind).toBe("demo");
    expect(lu.passwordHash.startsWith("scrypt$")).toBe(false); // no password can ever sign in

    // demo learners start with some pre-loaded Maths evidence and a fresh Physics topic
    const pre = await db.select().from(s.assessmentAnswers).where(eq(s.assessmentAnswers.learnerId, learner));
    expect(pre.length).toBeGreaterThan(0);
    expect(pre.every((a) => a.isCorrect)).toBe(true);

    // answer the Physics diagnostic with a misconception
    const [topic] = await db.select().from(s.topics).where(eq(s.topics.code, "PHYS.FM.N2L"));
    expect(topic.status).toBe("available");
    const sid = await startSession(learner, topic.id);
    const [sess] = await db.select().from(s.learningSessions).where(eq(s.learningSessions.id, sid));
    const [q] = await db.select().from(s.questions).where(eq(s.questions.id, sess.data.currentQuestionId!));
    const input =
      q.type === "mcq"
        ? { optionId: (await db.select().from(s.questionOptions).where(eq(s.questionOptions.questionId, q.id))).find((o) => o.misconceptionId)!.id }
        : { value: String(q.numericKey!.commonErrors![0].value) };
    await submitAnswer(learner, sid, { questionId: q.id, clientAnswerId: randomUUID(), ...input });

    const classId = await sampleClassId();
    const classes = await teacherClasses(teacher);
    expect(classes.map((c) => c.id)).toContain(classId);
    const d = await getClassInsights(teacher, classId);
    const me = d!.learners.find((l) => l.id === learner)!;
    expect(me.kind).toBe("demo");
    expect(me.answers).toBe(pre.length + 1);
    expect(me.activeMisconceptions.length).toBe(1);
    expect(d!.misconceptions.some((m) => m.label === me.activeMisconceptions[0] && m.stillActive >= 1)).toBe(true);

    // a learner (or any non-member teacher) cannot read the class
    expect(await getClassInsights(learner, classId)).toBeNull();

    // expired demos are deleted with everything they recorded
    await db.update(s.users).set({ createdAt: new Date(Date.now() - 25 * 3600_000) }).where(eq(s.users.id, learner));
    expect(await deleteExpiredDemos()).toBeGreaterThanOrEqual(1);
    expect(await db.select().from(s.assessmentAnswers).where(eq(s.assessmentAnswers.learnerId, learner))).toHaveLength(0);
  });
});
