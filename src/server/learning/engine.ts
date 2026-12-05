import "server-only";
import { and, asc, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { db, type Tx } from "@/server/db/client";
import {
  assessmentAnswers,
  contentChunks,
  learningObjectives,
  learningSessions,
  lessonPlans,
  masteryEvents,
  masteryRecords,
  misconceptionEvidence,
  misconceptions,
  questionOptions,
  questions,
  topics,
  type SessionData,
} from "@/server/db/schema";
import { scoreNumeric } from "./scoring";
import { computeMastery, MASTERY_RULES_VERSION, type Evidence, type MasteryResult } from "./mastery";

export class EngineError extends Error {
  constructor(
    message: string,
    public code: "not_found" | "forbidden" | "conflict" | "invalid",
  ) {
    super(message);
  }
}

type Channel = "pwa" | "whatsapp";
type Session = typeof learningSessions.$inferSelect;

/* ───────────────────────── session lifecycle ───────────────────────── */

/** Starts (or resumes) a learning session. One active session per learner per topic. */
export async function startSession(
  learnerId: string,
  topicId: string,
  opts: { mode?: "topic" | "revision"; objectiveId?: string; channel?: Channel } = {},
): Promise<string> {
  const mode = opts.mode ?? "topic";
  const channel = opts.channel ?? "pwa";
  return db.transaction(async (tx) => {
    const [topic] = await tx.select().from(topics).where(eq(topics.id, topicId));
    if (!topic || topic.status !== "available") throw new EngineError("This topic isn't available yet.", "not_found");

    const active = await tx
      .select()
      .from(learningSessions)
      .where(
        and(
          eq(learningSessions.learnerId, learnerId),
          eq(learningSessions.topicId, topicId),
          notInArray(learningSessions.state, ["completed", "abandoned"]),
        ),
      )
      .orderBy(desc(learningSessions.lastActivityAt));

    if (mode === "topic" && active[0] && active[0].data.mode === "topic") return active[0].id;
    // a revision request replaces any open session for this topic
    for (const s of active)
      await tx.update(learningSessions).set({ state: "abandoned" }).where(eq(learningSessions.id, s.id));

    const objectives = await tx
      .select()
      .from(learningObjectives)
      .where(eq(learningObjectives.topicId, topicId))
      .orderBy(asc(learningObjectives.sortOrder));

    if (mode === "revision") {
      const objectiveId = opts.objectiveId;
      if (!objectiveId || !objectives.some((o) => o.id === objectiveId))
        throw new EngineError("Choose an objective to revise.", "invalid");
      const data: SessionData = {
        mode: "revision",
        diagnosticQueue: [],
        objectiveQueue: [objectiveId],
        focusObjectiveId: objectiveId,
        hintsShown: 0,
        teachingChunkIds: [],
        seenQuestionIds: [],
      };
      const [s] = await tx
        .insert(learningSessions)
        .values({ learnerId, topicId, state: "teaching", data, startedChannel: channel, lastChannel: channel })
        .returning();
      await planTeaching(tx, s, objectiveId, "revision");
      return s.id;
    }

    const diag = await tx
      .select({ id: questions.id, objectiveId: questions.objectiveId })
      .from(questions)
      .where(and(eq(questions.role, "diagnostic"), inArray(questions.objectiveId, objectives.map((o) => o.id))));
    const order = new Map(objectives.map((o, i) => [o.id, i]));
    diag.sort((a, b) => order.get(a.objectiveId)! - order.get(b.objectiveId)!);

    const data: SessionData = {
      mode: "topic",
      diagnosticQueue: diag.slice(1).map((q) => q.id),
      objectiveQueue: objectives.map((o) => o.id),
      currentQuestionId: diag[0]?.id,
      hintsShown: 0,
      teachingChunkIds: [],
      seenQuestionIds: [],
    };
    const [s] = await tx
      .insert(learningSessions)
      .values({ learnerId, topicId, state: "diagnosing", data, startedChannel: channel, lastChannel: channel })
      .returning();
    return s.id;
  });
}

async function lockSession(tx: Tx, learnerId: string, sessionId: string): Promise<Session> {
  const rows = await tx.execute<{ id: string }>(sql`SELECT id FROM learning_sessions WHERE id = ${sessionId} FOR UPDATE`);
  if (!rows.rows.length) throw new EngineError("Session not found.", "not_found");
  const [s] = await tx.select().from(learningSessions).where(eq(learningSessions.id, sessionId));
  if (s.learnerId !== learnerId) throw new EngineError("Session not found.", "forbidden");
  return s;
}

async function saveSession(tx: Tx, s: Session, patch: Partial<Pick<Session, "state" | "data" | "completedAt">>, channel: Channel) {
  await tx
    .update(learningSessions)
    .set({ ...patch, lastChannel: channel, lastActivityAt: new Date(), version: s.version + 1 })
    .where(eq(learningSessions.id, s.id));
  Object.assign(s, patch, { version: s.version + 1 });
}

/* ───────────────────────── answers ───────────────────────── */

export type SubmitInput = {
  questionId: string;
  clientAnswerId: string;
  optionId?: string;
  value?: string;
  channel?: Channel;
};

export type SubmitResult =
  | { status: "recorded"; answerId: string }
  | { status: "duplicate"; answerId: string }
  | { status: "unreadable"; message: string };

export async function submitAnswer(learnerId: string, sessionId: string, input: SubmitInput): Promise<SubmitResult> {
  const channel = input.channel ?? "pwa";
  return db.transaction(async (tx) => {
    const s = await lockSession(tx, learnerId, sessionId);

    // idempotency: same client answer id → same result, no double-saving
    const [dup] = await tx
      .select({ id: assessmentAnswers.id })
      .from(assessmentAnswers)
      .where(and(eq(assessmentAnswers.learnerId, learnerId), eq(assessmentAnswers.clientAnswerId, input.clientAnswerId)));
    if (dup) return { status: "duplicate", answerId: dup.id };

    if (!["diagnosing", "practising", "verifying"].includes(s.state) || s.data.pendingFeedbackAnswerId)
      throw new EngineError("This session isn't waiting for an answer.", "conflict");
    if (s.data.currentQuestionId !== input.questionId)
      throw new EngineError("That question is no longer active — the session moved on.", "conflict");

    const [q] = await tx.select().from(questions).where(eq(questions.id, input.questionId));
    if (!q) throw new EngineError("Question not found.", "not_found");

    let isCorrect = false;
    let misconceptionId: string | null = null;
    let raw = "";
    let selectedOptionId: string | null = null;
    let source: "distractor" | "common_error" = "distractor";

    if (q.type === "mcq") {
      const [opt] = await tx
        .select()
        .from(questionOptions)
        .where(and(eq(questionOptions.id, input.optionId ?? "00000000-0000-0000-0000-000000000000"), eq(questionOptions.questionId, q.id)));
      if (!opt) return { status: "unreadable", message: "Choose one of the options." };
      isCorrect = opt.isCorrect;
      misconceptionId = opt.misconceptionId;
      raw = `${opt.label}. ${opt.body}`;
      selectedOptionId = opt.id;
    } else {
      const res = scoreNumeric(input.value ?? "", q.numericKey!);
      if (res.unreadable)
        return { status: "unreadable", message: "Type your answer as a number, e.g. 2.5 (units are optional)." };
      isCorrect = res.isCorrect;
      raw = (input.value ?? "").trim().slice(0, 100);
      source = "common_error";
      if (res.misconceptionCode) {
        const [m] = await tx.select({ id: misconceptions.id }).from(misconceptions).where(eq(misconceptions.code, res.misconceptionCode));
        misconceptionId = m?.id ?? null;
      }
    }

    const hintsUsed = s.data.hintsShown;
    const phase = s.state === "diagnosing" ? "diagnostic" : s.state === "verifying" ? "verification" : "practice";
    const [answer] = await tx
      .insert(assessmentAnswers)
      .values({
        learnerId,
        sessionId,
        questionId: q.id,
        objectiveId: q.objectiveId,
        curriculumVersionId: q.curriculumVersionId,
        questionVersion: q.version,
        phase,
        channel,
        rawAnswer: raw,
        selectedOptionId,
        isCorrect,
        misconceptionId,
        hintsUsed,
        independent: hintsUsed === 0,
        difficulty: q.difficulty,
        clientAnswerId: input.clientAnswerId,
      })
      .returning({ id: assessmentAnswers.id });

    if (misconceptionId)
      await tx.insert(misconceptionEvidence).values({
        learnerId,
        misconceptionId,
        answerId: answer.id,
        source,
        confidence: 0.9, // deterministic match to a reviewed distractor / known wrong value
      });

    await recomputeMastery(tx, learnerId, q.objectiveId);

    await saveSession(
      tx,
      s,
      {
        data: {
          ...s.data,
          pendingFeedbackAnswerId: answer.id,
          seenQuestionIds: [...new Set([...s.data.seenQuestionIds, q.id])],
        },
      },
      channel,
    );
    return { status: "recorded", answerId: answer.id };
  });
}

export async function revealHint(learnerId: string, sessionId: string, channel: Channel = "pwa") {
  await db.transaction(async (tx) => {
    const s = await lockSession(tx, learnerId, sessionId);
    if (!s.data.currentQuestionId || s.data.pendingFeedbackAnswerId) return;
    const [q] = await tx.select({ hints: questions.hints }).from(questions).where(eq(questions.id, s.data.currentQuestionId));
    const next = Math.min(s.data.hintsShown + 1, q?.hints.length ?? 0);
    if (next !== s.data.hintsShown) await saveSession(tx, s, { data: { ...s.data, hintsShown: next } }, channel);
  });
}

/* ───────────────────────── mastery ───────────────────────── */

async function loadEvidence(tx: Tx, learnerId: string, objectiveId: string): Promise<Evidence[]> {
  const rows = await tx
    .select()
    .from(assessmentAnswers)
    .where(and(eq(assessmentAnswers.learnerId, learnerId), eq(assessmentAnswers.objectiveId, objectiveId)))
    .orderBy(asc(assessmentAnswers.createdAt));
  if (!rows.length) return [];
  const qIds = [...new Set(rows.map((r) => r.questionId))];
  const opts = await tx
    .select({ questionId: questionOptions.questionId, misconceptionId: questionOptions.misconceptionId })
    .from(questionOptions)
    .where(inArray(questionOptions.questionId, qIds));
  const qs = await tx.select({ id: questions.id, key: questions.numericKey }).from(questions).where(inArray(questions.id, qIds));
  const codes = [...new Set(qs.flatMap((q) => q.key?.commonErrors?.map((e) => e.misconception) ?? []))];
  const codeRows = codes.length
    ? await tx.select({ id: misconceptions.id, code: misconceptions.code }).from(misconceptions).where(inArray(misconceptions.code, codes))
    : [];
  const detectable = new Map<string, string[]>();
  for (const o of opts) if (o.misconceptionId) detectable.set(o.questionId, [...(detectable.get(o.questionId) ?? []), o.misconceptionId]);
  for (const q of qs)
    for (const e of q.key?.commonErrors ?? []) {
      const id = codeRows.find((c) => c.code === e.misconception)?.id;
      if (id) detectable.set(q.id, [...new Set([...(detectable.get(q.id) ?? []), id])]);
    }
  return rows.map((r) => ({
    answerId: r.id,
    questionId: r.questionId,
    phase: r.phase,
    isCorrect: r.isCorrect,
    independent: r.independent,
    difficulty: r.difficulty,
    createdAt: r.createdAt,
    misconceptionId: r.misconceptionId,
    detectableMisconceptionIds: detectable.get(r.questionId) ?? [],
  }));
}

/** Recomputes mastery from all stored evidence and writes an auditable event on any state change. */
export async function recomputeMastery(tx: Tx, learnerId: string, objectiveId: string): Promise<MasteryResult> {
  const evidence = await loadEvidence(tx, learnerId, objectiveId);
  const result = computeMastery(evidence, new Date());
  const [prev] = await tx
    .select()
    .from(masteryRecords)
    .where(and(eq(masteryRecords.learnerId, learnerId), eq(masteryRecords.objectiveId, objectiveId)));

  const values = {
    learnerId,
    objectiveId,
    state: result.state,
    score: result.score,
    evidenceCount: result.evidenceCount,
    activeMisconceptionIds: result.activeMisconceptionIds,
    verifiedAt: result.verifiedAt,
    reviewStage: result.reviewStage,
    nextReviewAt: result.nextReviewAt,
    rulesVersion: MASTERY_RULES_VERSION,
    updatedAt: new Date(),
  };
  await tx
    .insert(masteryRecords)
    .values(values)
    .onConflictDoUpdate({ target: [masteryRecords.learnerId, masteryRecords.objectiveId], set: values });

  const fromState = prev?.state ?? "not_started";
  if (fromState !== result.state)
    await tx.insert(masteryEvents).values({
      learnerId,
      objectiveId,
      fromState,
      toState: result.state,
      scoreBefore: prev?.score ?? 0,
      scoreAfter: result.score,
      reason: result.reason,
      evidenceAnswerIds: result.evidenceAnswerIds,
      rulesVersion: MASTERY_RULES_VERSION,
    });
  return result;
}

/* ───────────────────────── moving the session forward ───────────────────────── */

async function chunkIds(tx: Tx, objectiveId: string, kinds: string[], misconceptionId?: string | null) {
  const rows = await tx
    .select({ id: contentChunks.id, kind: contentChunks.kind, misconceptionId: contentChunks.misconceptionId })
    .from(contentChunks)
    .where(eq(contentChunks.objectiveId, objectiveId))
    .orderBy(asc(contentChunks.sortOrder));
  const out: string[] = [];
  for (const k of kinds) {
    const c =
      k === "remediation"
        ? rows.find((r) => r.kind === "remediation" && r.misconceptionId === misconceptionId)
        : rows.find((r) => r.kind === k);
    if (c) out.push(c.id);
  }
  return out;
}

type Strategy = "full_lesson" | "fast_track" | "remediation" | "alt_explanation" | "revision";

/** Chooses what to teach for an objective, records the reason, and moves the session to teaching. */
async function planTeaching(
  tx: Tx,
  s: Session,
  objectiveId: string,
  strategy: Strategy,
  ctx: { misconceptionId?: string | null; channel?: Channel } = {},
) {
  const [obj] = await tx.select().from(learningObjectives).where(eq(learningObjectives.id, objectiveId));
  let mis: { label: string } | undefined;
  if (ctx.misconceptionId)
    [mis] = await tx.select({ label: misconceptions.label }).from(misconceptions).where(eq(misconceptions.id, ctx.misconceptionId));

  let kinds: string[];
  let reason: string;
  switch (strategy) {
    case "fast_track":
      kinds = ["summary"];
      reason = `You answered the diagnostic for “${obj.shortLabel}” correctly, so we'll skip the full lesson and go straight to practice. It still needs independent answers before it counts as mastered.`;
      break;
    case "remediation":
      kinds = ["remediation", "alt_explanation"];
      reason = mis
        ? `Your answer suggests a common misconception: “${mis.label}”. Here's a different way to look at it before you try again.`
        : "Let's look at this from a different angle before you try again.";
      break;
    case "alt_explanation":
      kinds = ["alt_explanation", "worked_example", "summary"];
      reason = `A couple of answers on “${obj.shortLabel}” didn't work out, so here's a different explanation with a worked example.`;
      break;
    case "revision":
      kinds = ["summary", "worked_example"];
      reason = `Revision for “${obj.shortLabel}”: a quick recap, then practice. Correct answers without hints keep your mastery secure.`;
      break;
    default:
      kinds = ctx.misconceptionId
        ? ["explanation", "local_example", "remediation"]
        : ["explanation", "local_example", "worked_example"];
      reason = mis
        ? `In the diagnostic your answer suggested “${mis.label}”. We'll start here with a full explanation, a local example and a note on that misconception.`
        : `The diagnostic showed a gap in “${obj.shortLabel}”, so we'll start with a full explanation and examples.`;
  }
  const ids = await chunkIds(tx, objectiveId, kinds, ctx.misconceptionId);
  await tx.insert(lessonPlans).values({ sessionId: s.id, objectiveId, strategy, chunkIds: ids, reason });
  await saveSession(
    tx,
    s,
    {
      state: strategy === "remediation" ? "remediating" : "teaching",
      data: {
        ...s.data,
        focusObjectiveId: objectiveId,
        currentQuestionId: undefined,
        pendingFeedbackAnswerId: undefined,
        hintsShown: 0,
        teachingChunkIds: ids,
        teachingReason: reason,
      },
    },
    ctx.channel ?? "pwa",
  );
}

async function pickQuestion(tx: Tx, s: Session, objectiveId: string, role: "practice" | "verification", avoidId?: string) {
  const pool = await tx
    .select({ id: questions.id, difficulty: questions.difficulty })
    .from(questions)
    .where(and(eq(questions.objectiveId, objectiveId), eq(questions.role, role)))
    .orderBy(asc(questions.difficulty), asc(questions.code));
  const unseen = pool.filter((q) => !s.data.seenQuestionIds.includes(q.id));
  if (unseen.length) return unseen[0].id;
  // all seen: choose the one answered least recently by this learner (never the one just answered)
  const last = await tx
    .select({ questionId: assessmentAnswers.questionId, at: sql<Date>`max(${assessmentAnswers.createdAt})` })
    .from(assessmentAnswers)
    .where(and(eq(assessmentAnswers.learnerId, s.learnerId), inArray(assessmentAnswers.questionId, pool.map((p) => p.id))))
    .groupBy(assessmentAnswers.questionId);
  const lastAt = new Map(last.map((l) => [l.questionId, new Date(l.at).getTime()]));
  const candidates = pool.filter((p) => p.id !== avoidId);
  candidates.sort((a, b) => (lastAt.get(a.id) ?? 0) - (lastAt.get(b.id) ?? 0));
  return (candidates[0] ?? pool[0]).id;
}

async function askQuestion(tx: Tx, s: Session, state: "practising" | "verifying", questionId: string, channel: Channel) {
  await saveSession(
    tx,
    s,
    {
      state,
      data: { ...s.data, currentQuestionId: questionId, pendingFeedbackAnswerId: undefined, hintsShown: 0, teachingChunkIds: [], teachingReason: undefined },
    },
    channel,
  );
}

/** After diagnosis or after finishing an objective: pick the next objective (gaps first) or complete. */
async function planNextObjective(tx: Tx, s: Session, channel: Channel) {
  const records = await tx
    .select()
    .from(masteryRecords)
    .where(and(eq(masteryRecords.learnerId, s.learnerId), inArray(masteryRecords.objectiveId, s.data.objectiveQueue.length ? s.data.objectiveQueue : ["00000000-0000-0000-0000-000000000000"])));
  const verified = new Set(records.filter((r) => r.state === "verified").map((r) => r.objectiveId));
  const queue = s.data.objectiveQueue.filter((id) => !verified.has(id));
  if (!queue.length) {
    await saveSession(
      tx,
      s,
      { state: "completed", completedAt: new Date(), data: { ...s.data, objectiveQueue: [], currentQuestionId: undefined, pendingFeedbackAnswerId: undefined, focusObjectiveId: undefined } },
      channel,
    );
    return;
  }

  // diagnostic results for this session, to put gaps first
  const diag = await tx
    .select()
    .from(assessmentAnswers)
    .where(and(eq(assessmentAnswers.sessionId, s.id), eq(assessmentAnswers.phase, "diagnostic")));
  const wrong = queue.find((id) => diag.some((d) => d.objectiveId === id && !d.isCorrect));
  const focus = wrong ?? queue[0];
  const d = diag.find((x) => x.objectiveId === focus);
  s.data = { ...s.data, objectiveQueue: queue };
  if (d && d.isCorrect) await planTeaching(tx, s, focus, "fast_track", { channel });
  else await planTeaching(tx, s, focus, "full_lesson", { misconceptionId: d?.misconceptionId, channel });
}

/** Advances the session after feedback has been read, or after a teaching step. */
export async function continueSession(learnerId: string, sessionId: string, channel: Channel = "pwa") {
  await db.transaction(async (tx) => {
    const s = await lockSession(tx, learnerId, sessionId);

    if (s.state === "teaching" || s.state === "remediating") {
      const objectiveId = s.data.focusObjectiveId!;
      const qid = await pickQuestion(tx, s, objectiveId, "practice");
      await askQuestion(tx, s, "practising", qid, channel);
      return;
    }

    const answerId = s.data.pendingFeedbackAnswerId;
    if (!answerId) return; // nothing to advance
    const [a] = await tx.select().from(assessmentAnswers).where(eq(assessmentAnswers.id, answerId));

    if (s.state === "diagnosing") {
      const [next, ...rest] = s.data.diagnosticQueue;
      if (next) {
        s.data = { ...s.data, diagnosticQueue: rest };
        await saveSession(tx, s, { data: { ...s.data, currentQuestionId: next, pendingFeedbackAnswerId: undefined, hintsShown: 0 } }, channel);
      } else {
        await planNextObjective(tx, s, channel);
      }
      return;
    }

    const objectiveId = s.data.focusObjectiveId!;
    const [record] = await tx
      .select()
      .from(masteryRecords)
      .where(and(eq(masteryRecords.learnerId, learnerId), eq(masteryRecords.objectiveId, objectiveId)));

    if (s.state === "verifying") {
      if (record?.state === "verified") {
        s.data = { ...s.data, objectiveQueue: s.data.objectiveQueue.filter((id) => id !== objectiveId) };
        await planNextObjective(tx, s, channel);
      } else if (a.misconceptionId) {
        await planTeaching(tx, s, objectiveId, "remediation", { misconceptionId: a.misconceptionId, channel });
      } else {
        await planTeaching(tx, s, objectiveId, "alt_explanation", { channel });
      }
      return;
    }

    // practising
    if (record?.state === "provisional") {
      const qid = await pickQuestion(tx, s, objectiveId, "verification");
      await askQuestion(tx, s, "verifying", qid, channel);
      return;
    }
    if (s.data.mode === "revision" && (record?.state === "verified" || record?.state === "revision_due") && a.isCorrect) {
      // a successful review answer on an already-verified objective completes the revision
      await saveSession(tx, s, { state: "completed", completedAt: new Date(), data: { ...s.data, pendingFeedbackAnswerId: undefined, currentQuestionId: undefined } }, channel);
      return;
    }
    if (!a.isCorrect && a.misconceptionId) {
      await planTeaching(tx, s, objectiveId, "remediation", { misconceptionId: a.misconceptionId, channel });
      return;
    }
    if (!a.isCorrect) {
      // two wrong in a row (no specific misconception) → change the explanation
      const lastTwo = await tx
        .select({ isCorrect: assessmentAnswers.isCorrect })
        .from(assessmentAnswers)
        .where(and(eq(assessmentAnswers.sessionId, s.id), eq(assessmentAnswers.objectiveId, objectiveId)))
        .orderBy(desc(assessmentAnswers.createdAt))
        .limit(2);
      if (lastTwo.length === 2 && lastTwo.every((x) => !x.isCorrect)) {
        await planTeaching(tx, s, objectiveId, "alt_explanation", { channel });
        return;
      }
    }
    const qid = await pickQuestion(tx, s, objectiveId, "practice", a.questionId);
    await askQuestion(tx, s, "practising", qid, channel);
  });
}
