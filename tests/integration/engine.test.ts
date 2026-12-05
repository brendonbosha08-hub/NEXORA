import { afterAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, pool } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { continueSession, EngineError, revealHint, startSession, submitAnswer } from "@/server/learning/engine";
import { getSessionView } from "@/server/learning/queries";

async function makeLearner() {
  const [u] = await db
    .insert(s.users)
    .values({ username: `t_${randomUUID().slice(0, 8)}`, displayName: "Test", passwordHash: "x" })
    .returning();
  await db.insert(s.learnerProfiles).values({ userId: u.id, ageBand: "16-17", onboardingCompletedAt: new Date() });
  return u.id;
}

async function topicId() {
  const [t] = await db.select().from(s.topics).where(eq(s.topics.code, "PHYS.FM.N2L"));
  return t.id;
}

async function session(id: string) {
  const [row] = await db.select().from(s.learningSessions).where(eq(s.learningSessions.id, id));
  return row;
}

/** Builds an answer for the current question: correct, or a specific wrong/misconception answer. */
async function answerFor(questionId: string, kind: "correct" | "misconception" | "wrong") {
  const [q] = await db.select().from(s.questions).where(eq(s.questions.id, questionId));
  if (q.type === "mcq") {
    const opts = await db.select().from(s.questionOptions).where(eq(s.questionOptions.questionId, q.id));
    const o =
      kind === "correct"
        ? opts.find((x) => x.isCorrect)
        : kind === "misconception"
          ? opts.find((x) => x.misconceptionId)
          : opts.find((x) => !x.isCorrect && !x.misconceptionId);
    return { optionId: o!.id };
  }
  if (kind === "correct") return { value: String(q.numericKey!.value) };
  if (kind === "misconception") return { value: String(q.numericKey!.commonErrors![0].value) };
  return { value: "123456" };
}

async function answer(learner: string, sid: string, kind: "correct" | "misconception" | "wrong") {
  const cur = await session(sid);
  const qid = cur.data.currentQuestionId!;
  const res = await submitAnswer(learner, sid, { questionId: qid, clientAnswerId: randomUUID(), ...(await answerFor(qid, kind)) });
  expect(res.status).toBe("recorded");
  return qid;
}

afterAll(async () => {
  await pool.end();
});

describe("learning engine (Newton's Second Law, no AI)", () => {
  it("runs diagnose → remediate → practise → verify, recording evidence and mastery events", async () => {
    const learner = await makeLearner();
    const sid = await startSession(learner, await topicId());
    expect((await session(sid)).state).toBe("diagnosing");

    // resume: starting again returns the same session
    expect(await startSession(learner, await topicId())).toBe(sid);

    // Diagnostic: O1 Q1 with the "force needed for motion" misconception, everything else correct
    await answer(learner, sid, "misconception");
    let view = await getSessionView(learner, sid);
    expect(view!.view).toBe("feedback");
    if (view?.view === "feedback") expect(view.feedback.misconception?.label).toMatch(/force is needed/i);
    await continueSession(learner, sid);
    for (let i = 0; i < 3; i++) {
      await answer(learner, sid, "correct");
      await continueSession(learner, sid);
    }

    // Planning: gap first, with the misconception addressed and a recorded reason
    let cur = await session(sid);
    expect(cur.state).toBe("teaching");
    const [o1] = await db.select().from(s.learningObjectives).where(eq(s.learningObjectives.code, "PHYS.N2L.O1"));
    expect(cur.data.focusObjectiveId).toBe(o1.id);
    const [plan] = await db.select().from(s.lessonPlans).where(eq(s.lessonPlans.sessionId, sid));
    expect(plan.strategy).toBe("full_lesson");
    expect(plan.reason).toMatch(/misconception|suggested/i);
    view = await getSessionView(learner, sid);
    expect(view!.view).toBe("teaching");
    if (view?.view === "teaching") expect(view.teaching.chunks.some((c) => c.kind === "remediation")).toBe(true);

    // Practise: misconception again → adaptive remediation
    await continueSession(learner, sid);
    expect((await session(sid)).state).toBe("practising");
    await answer(learner, sid, "misconception");
    await continueSession(learner, sid);
    cur = await session(sid);
    expect(cur.state).toBe("remediating");
    const plans = await db.select().from(s.lessonPlans).where(eq(s.lessonPlans.sessionId, sid));
    expect(plans.map((p) => p.strategy)).toContain("remediation");

    // Practise correctly until provisional → verifying
    await continueSession(learner, sid);
    let guard = 0;
    while ((await session(sid)).state === "practising" && guard++ < 6) {
      await answer(learner, sid, "correct");
      await continueSession(learner, sid);
    }
    cur = await session(sid);
    expect(cur.state).toBe("verifying");
    const [rec] = await db
      .select()
      .from(s.masteryRecords)
      .where(and(eq(s.masteryRecords.learnerId, learner), eq(s.masteryRecords.objectiveId, o1.id)));
    expect(rec.state).toBe("provisional");
    expect(rec.activeMisconceptionIds).toEqual([]);

    // Verify
    await answer(learner, sid, "correct");
    const [rec2] = await db
      .select()
      .from(s.masteryRecords)
      .where(and(eq(s.masteryRecords.learnerId, learner), eq(s.masteryRecords.objectiveId, o1.id)));
    expect(rec2.state).toBe("verified");
    expect(rec2.nextReviewAt).not.toBeNull();
    await continueSession(learner, sid);

    // the session moves to the next objective (O2 was correct in the diagnostic → fast track)
    cur = await session(sid);
    expect(cur.state).toBe("teaching");
    expect(cur.data.focusObjectiveId).not.toBe(o1.id);
    const latest = await db.select().from(s.lessonPlans).where(eq(s.lessonPlans.sessionId, sid));
    expect(latest.at(-1)!.strategy).toBe("fast_track");

    // Mastery events form an auditable trail for O1
    const events = await db
      .select()
      .from(s.masteryEvents)
      .where(and(eq(s.masteryEvents.learnerId, learner), eq(s.masteryEvents.objectiveId, o1.id)));
    const states = events.map((e) => e.toState);
    expect(states).toContain("diagnosing");
    expect(states).toContain("provisional");
    expect(states.at(-1)).toBe("verified");
    expect(events.every((e) => e.evidenceAnswerIds.length > 0 && e.rulesVersion)).toBe(true);

    // Misconception evidence was stored, linked to answers
    const me = await db.select().from(s.misconceptionEvidence).where(eq(s.misconceptionEvidence.learnerId, learner));
    expect(me.length).toBe(2);
  });

  it("is idempotent for a repeated client answer id", async () => {
    const learner = await makeLearner();
    const sid = await startSession(learner, await topicId());
    const qid = (await session(sid)).data.currentQuestionId!;
    const clientAnswerId = randomUUID();
    const input = { questionId: qid, clientAnswerId, ...(await answerFor(qid, "correct")) };
    const a = await submitAnswer(learner, sid, input);
    const b = await submitAnswer(learner, sid, input);
    expect(a.status).toBe("recorded");
    expect(b.status).toBe("duplicate");
    const rows = await db.select().from(s.assessmentAnswers).where(eq(s.assessmentAnswers.sessionId, sid));
    expect(rows).toHaveLength(1);
  });

  it("hints make an answer non-independent", async () => {
    const learner = await makeLearner();
    const sid = await startSession(learner, await topicId());
    await revealHint(learner, sid);
    await revealHint(learner, sid);
    await revealHint(learner, sid); // capped at the number of hints
    expect((await session(sid)).data.hintsShown).toBe(2);
    await answer(learner, sid, "correct");
    const [row] = await db.select().from(s.assessmentAnswers).where(eq(s.assessmentAnswers.sessionId, sid));
    expect(row.hintsUsed).toBe(2);
    expect(row.independent).toBe(false);
  });

  it("rejects answers to a question that is not current, and other learners' sessions", async () => {
    const learner = await makeLearner();
    const other = await makeLearner();
    const sid = await startSession(learner, await topicId());
    const [anyQ] = await db.select().from(s.questions).where(eq(s.questions.code, "PHYS.N2L.O3.V2"));
    await expect(submitAnswer(learner, sid, { questionId: anyQ.id, clientAnswerId: randomUUID(), value: "1" })).rejects.toThrow(EngineError);
    const qid = (await session(sid)).data.currentQuestionId!;
    await expect(submitAnswer(other, sid, { questionId: qid, clientAnswerId: randomUUID(), value: "1" })).rejects.toThrow(EngineError);
    expect(await getSessionView(other, sid)).toBeNull();
  });

  it("unreadable numeric answers are not stored as evidence", async () => {
    const learner = await makeLearner();
    const sid = await startSession(learner, await topicId());
    // move to the first numeric diagnostic question
    await answer(learner, sid, "correct");
    await continueSession(learner, sid);
    await answer(learner, sid, "correct");
    await continueSession(learner, sid);
    const qid = (await session(sid)).data.currentQuestionId!;
    const res = await submitAnswer(learner, sid, { questionId: qid, clientAnswerId: randomUUID(), value: "no idea" });
    expect(res.status).toBe("unreadable");
    const rows = await db.select().from(s.assessmentAnswers).where(eq(s.assessmentAnswers.sessionId, sid));
    expect(rows).toHaveLength(2);
  });
});
