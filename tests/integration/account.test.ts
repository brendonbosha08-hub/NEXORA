import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, pool } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { createDemoAccount } from "@/server/classes/demo";
import { startSession, submitAnswer } from "@/server/learning/engine";
import { deleteLearner, exportLearnerData } from "@/server/account/data";
import { openReports, reportQuestion, resolveReports } from "@/server/account/reports";

afterAll(async () => {
  await pool.end();
});

async function answerOne(learner: string) {
  const [topic] = await db.select().from(s.topics).where(eq(s.topics.code, "PHYS.FM.N2L"));
  const sid = await startSession(learner, topic.id);
  const [sess] = await db.select().from(s.learningSessions).where(eq(s.learningSessions.id, sid));
  const [q] = await db.select().from(s.questions).where(eq(s.questions.id, sess.data.currentQuestionId!));
  const input =
    q.type === "mcq"
      ? { optionId: (await db.select().from(s.questionOptions).where(eq(s.questionOptions.questionId, q.id)))[0].id }
      : { value: "1" };
  await submitAnswer(learner, sid, { questionId: q.id, clientAnswerId: randomUUID(), ...input });
  const [a] = await db.select().from(s.assessmentAnswers).where(eq(s.assessmentAnswers.sessionId, sid));
  return { answerId: a.id, questionId: q.id };
}

describe("account and data controls", () => {
  it("exports a learner's data without secrets", async () => {
    const learner = await createDemoAccount("learner");
    await answerOne(learner);
    const data = await exportLearnerData(learner);
    expect(data.account?.id).toBe(learner);
    expect(data.answers.length).toBeGreaterThan(0);
    expect(data.mastery.length).toBeGreaterThan(0);
    const text = JSON.stringify(data);
    expect(text).not.toContain("passwordHash");
    expect(text).not.toContain("tokenHash");
    expect(text).not.toContain("Hash");
  });

  it("reports go through the learner's own answer, are anonymous to reviewers, and survive account deletion", async () => {
    const learner = await createDemoAccount("learner");
    const other = await createDemoAccount("learner");
    const { answerId, questionId } = await answerOne(learner);

    // someone else's answer id is refused
    expect(await reportQuestion(other, answerId, "typo", null)).toBe(false);
    expect(await reportQuestion(learner, answerId, "wrong_answer", "Option B should be right")).toBe(true);
    expect(await reportQuestion(learner, answerId, "unclear", null)).toBe(true); // updates, not duplicates
    const mine = await db.select().from(s.questionReports).where(eq(s.questionReports.reporterId, learner));
    expect(mine).toHaveLength(1);
    expect(mine[0].reason).toBe("unclear");

    const open = await openReports(100);
    const r = open.find((x) => x.questionId === questionId)!;
    expect(r.reports).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(r)).not.toContain(learner);

    await deleteLearner(learner);
    expect(await db.select().from(s.users).where(eq(s.users.id, learner))).toHaveLength(0);
    expect(await db.select().from(s.assessmentAnswers).where(eq(s.assessmentAnswers.learnerId, learner))).toHaveLength(0);
    expect(await db.select().from(s.masteryRecords).where(eq(s.masteryRecords.learnerId, learner))).toHaveLength(0);
    expect(await db.select().from(s.auditEvents).where(eq(s.auditEvents.actorUserId, learner))).toHaveLength(0);
    const kept = await db.select().from(s.questionReports).where(eq(s.questionReports.id, mine[0].id));
    expect(kept[0].reporterId).toBeNull();

    await resolveReports(other, questionId, "fixed");
    expect((await openReports(100)).find((x) => x.questionId === questionId)).toBeUndefined();
  });
});
