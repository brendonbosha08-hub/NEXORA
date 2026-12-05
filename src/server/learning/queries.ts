import "server-only";
import { and, asc, desc, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "@/server/db/client";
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
  subjects,
  topics,
} from "@/server/db/schema";
import type { MasteryState } from "./mastery";

export type ObjectiveProgress = { id: string; code: string; label: string; state: MasteryState; score: number };

async function objectiveProgress(learnerId: string, topicIds: string[]): Promise<Map<string, ObjectiveProgress[]>> {
  const out = new Map<string, ObjectiveProgress[]>();
  if (!topicIds.length) return out;
  const objs = await db
    .select()
    .from(learningObjectives)
    .where(inArray(learningObjectives.topicId, topicIds))
    .orderBy(asc(learningObjectives.sortOrder));
  const recs = objs.length
    ? await db
        .select()
        .from(masteryRecords)
        .where(and(eq(masteryRecords.learnerId, learnerId), inArray(masteryRecords.objectiveId, objs.map((o) => o.id))))
    : [];
  for (const o of objs) {
    const r = recs.find((x) => x.objectiveId === o.id);
    const list = out.get(o.topicId) ?? [];
    list.push({ id: o.id, code: o.code, label: o.shortLabel, state: (r?.state ?? "not_started") as MasteryState, score: r?.score ?? 0 });
    out.set(o.topicId, list);
  }
  return out;
}

export function topicPercent(objs: ObjectiveProgress[]) {
  if (!objs.length) return 0;
  const weight: Record<MasteryState, number> = {
    not_started: 0,
    diagnosing: 0.1,
    learning: 0.25,
    practising: 0.45,
    provisional: 0.75,
    verified: 1,
    revision_due: 0.85,
  };
  return Math.round((objs.reduce((s, o) => s + weight[o.state], 0) / objs.length) * 100);
}

/* ───────────── subjects & topics ───────────── */

export async function getSubjectsWithProgress(learnerId: string) {
  const subs = await db.select().from(subjects).orderBy(asc(subjects.sortOrder));
  const tps = await db.select().from(topics).orderBy(asc(topics.sortOrder));
  const prog = await objectiveProgress(learnerId, tps.filter((t) => t.status === "available").map((t) => t.id));
  return subs.map((s) => {
    const own = tps.filter((t) => t.subjectId === s.id && t.parentCode);
    const available = own.filter((t) => t.status === "available");
    const objs = available.flatMap((t) => prog.get(t.id) ?? []);
    return {
      ...s,
      topicCount: own.length,
      availableCount: available.length,
      percent: topicPercent(objs),
    };
  });
}

export async function getTopicTree(subjectSlug: string, learnerId: string) {
  const [subject] = await db.select().from(subjects).where(eq(subjects.slug, subjectSlug));
  if (!subject) return null;
  const tps = await db.select().from(topics).where(eq(topics.subjectId, subject.id)).orderBy(asc(topics.sortOrder));
  const prog = await objectiveProgress(learnerId, tps.filter((t) => t.status === "available").map((t) => t.id));
  const objectives = await db
    .select()
    .from(learningObjectives)
    .where(inArray(learningObjectives.topicId, tps.map((t) => t.id).concat("00000000-0000-0000-0000-000000000000")))
    .orderBy(asc(learningObjectives.sortOrder));
  const active = await db
    .select({ id: learningSessions.id, topicId: learningSessions.topicId })
    .from(learningSessions)
    .where(and(eq(learningSessions.learnerId, learnerId), notInArray(learningSessions.state, ["completed", "abandoned"])));
  const titleByCode = new Map(tps.map((t) => [t.code, t.title]));
  const units = tps.filter((t) => !t.parentCode);
  return {
    subject,
    units: units.map((u) => ({
      ...u,
      topics: tps
        .filter((t) => t.parentCode === u.code)
        .map((t) => ({
          ...t,
          prerequisites: t.prerequisiteCodes.map((c) => titleByCode.get(c) ?? c),
          objectives: objectives.filter((o) => o.topicId === t.id),
          progress: prog.get(t.id) ?? [],
          percent: topicPercent(prog.get(t.id) ?? []),
          activeSessionId: active.find((a) => a.topicId === t.id)?.id ?? null,
        })),
    })),
  };
}

/* ───────────── session view ───────────── */

export async function getSessionView(learnerId: string, sessionId: string) {
  const [s] = await db.select().from(learningSessions).where(eq(learningSessions.id, sessionId));
  if (!s || s.learnerId !== learnerId) return null;
  const [topic] = await db.select().from(topics).where(eq(topics.id, s.topicId));
  const [subject] = await db.select().from(subjects).where(eq(subjects.id, topic.subjectId));
  const progress = (await objectiveProgress(learnerId, [topic.id])).get(topic.id) ?? [];
  const focus = s.data.focusObjectiveId
    ? (await db.select().from(learningObjectives).where(eq(learningObjectives.id, s.data.focusObjectiveId)))[0]
    : undefined;

  const diagTotal = await db
    .select({ id: questions.id })
    .from(questions)
    .where(and(eq(questions.role, "diagnostic"), inArray(questions.objectiveId, progress.map((p) => p.id).concat("00000000-0000-0000-0000-000000000000"))));
  const diagDone = await db
    .select({ id: assessmentAnswers.id })
    .from(assessmentAnswers)
    .where(and(eq(assessmentAnswers.sessionId, s.id), eq(assessmentAnswers.phase, "diagnostic")));

  const base = {
    id: s.id,
    state: s.state,
    mode: s.data.mode,
    channel: { started: s.startedChannel, last: s.lastChannel },
    topic: { title: topic.title, slug: topic.slug, reviewStatus: topic.reviewStatus },
    subject: { name: subject.name, slug: subject.slug },
    focus: focus ? { id: focus.id, label: focus.shortLabel, statement: focus.statement } : null,
    progress,
    diagnostic: { done: diagDone.length, total: diagTotal.length },
  };

  if (s.data.pendingFeedbackAnswerId) {
    const [a] = await db.select().from(assessmentAnswers).where(eq(assessmentAnswers.id, s.data.pendingFeedbackAnswerId));
    const [q] = await db.select().from(questions).where(eq(questions.id, a.questionId));
    const mis = a.misconceptionId
      ? (await db.select().from(misconceptions).where(eq(misconceptions.id, a.misconceptionId)))[0]
      : null;
    const [rec] = await db
      .select()
      .from(masteryRecords)
      .where(and(eq(masteryRecords.learnerId, learnerId), eq(masteryRecords.objectiveId, a.objectiveId)));
    const [event] = await db
      .select()
      .from(masteryEvents)
      .where(and(eq(masteryEvents.learnerId, learnerId), eq(masteryEvents.objectiveId, a.objectiveId)))
      .orderBy(desc(masteryEvents.createdAt))
      .limit(1);
    const [mEv] = a.misconceptionId
      ? await db.select({ source: misconceptionEvidence.source, confidence: misconceptionEvidence.confidence }).from(misconceptionEvidence).where(eq(misconceptionEvidence.answerId, a.id))
      : [];
    const correctOption =
      q.type === "mcq"
        ? (await db.select().from(questionOptions).where(and(eq(questionOptions.questionId, q.id), eq(questionOptions.isCorrect, true))))[0]
        : null;
    return {
      ...base,
      view: "feedback" as const,
      feedback: {
        phase: a.phase,
        stem: q.stem,
        yourAnswer: q.type === "numeric" && !/[a-zµ]/i.test(a.rawAnswer) ? `${a.rawAnswer} ${q.numericKey?.unit ?? ""}`.trim() : a.rawAnswer,
        correctAnswer: q.type === "mcq" ? `${correctOption?.label}. ${correctOption?.body}` : `${q.numericKey?.value} ${q.numericKey?.unit ?? ""}`.trim(),
        isCorrect: a.isCorrect,
        independent: a.independent,
        hintsUsed: a.hintsUsed,
        solution: q.solution,
        misconception: mis ? { label: mis.label, description: mis.description } : null,
        mastery: rec ? { state: rec.state as MasteryState, score: rec.score } : null,
        masteryChanged: event && event.evidenceAnswerIds.includes(a.id) ? { from: event.fromState, to: event.toState, reason: event.reason } : null,
        /** the stored records behind this feedback ("how NEXORA decided") */
        proof: {
          answerId: a.id,
          savedAt: a.createdAt,
          channel: a.channel,
          phase: a.phase,
          questionCode: q.code,
          questionVersion: a.questionVersion,
          scoring: a.scoringMethod,
          rule:
            q.type === "mcq"
              ? "Compared your option with the answer key."
              : `Read your answer as a number and compared it with ${q.numericKey?.value} (±${Math.round((q.numericKey?.tolerance ?? 0) * 1000) / 10}%).`,
          misconceptionSource: mEv
            ? mEv.source === "distractor"
              ? "Your option is a known wrong answer that teachers link to this misconception."
              : "Your number matches the result of a known mistake for this question."
            : null,
          independent: a.independent,
          mastery: rec
            ? { score: rec.score, evidenceCount: rec.evidenceCount, rulesVersion: rec.rulesVersion, eventId: event && event.evidenceAnswerIds.includes(a.id) ? event.id : null }
            : null,
          ai: "None. Scoring and mastery are deterministic; AI never decides either.",
        },
      },
    };
  }

  if ((s.state === "teaching" || s.state === "remediating") && s.data.teachingChunkIds.length) {
    const chunks = await db.select().from(contentChunks).where(inArray(contentChunks.id, s.data.teachingChunkIds));
    const ordered = s.data.teachingChunkIds.map((id) => chunks.find((c) => c.id === id)!).filter(Boolean);
    const [plan] = await db
      .select()
      .from(lessonPlans)
      .where(eq(lessonPlans.sessionId, s.id))
      .orderBy(desc(lessonPlans.createdAt))
      .limit(1);
    return {
      ...base,
      view: "teaching" as const,
      teaching: {
        strategy: plan?.strategy ?? "full_lesson",
        reason: s.data.teachingReason ?? plan?.reason ?? "",
        chunks: ordered.map((c) => ({ id: c.id, kind: c.kind, title: c.title, body: c.body })),
      },
    };
  }

  if (s.data.currentQuestionId && ["diagnosing", "practising", "verifying"].includes(s.state)) {
    const [q] = await db.select().from(questions).where(eq(questions.id, s.data.currentQuestionId));
    const opts =
      q.type === "mcq"
        ? await db
            .select({ id: questionOptions.id, label: questionOptions.label, body: questionOptions.body })
            .from(questionOptions)
            .where(eq(questionOptions.questionId, q.id))
            .orderBy(asc(questionOptions.label))
        : [];
    return {
      ...base,
      view: "question" as const,
      question: {
        id: q.id,
        type: q.type,
        stem: q.stem,
        difficulty: q.difficulty,
        unit: q.numericKey?.unit ?? null,
        options: opts,
        hints: q.hints.slice(0, s.data.hintsShown),
        hintsTotal: q.hints.length,
      },
    };
  }

  return { ...base, view: "completed" as const };
}

export type SessionView = NonNullable<Awaited<ReturnType<typeof getSessionView>>>;

/* ───────────── dashboard, passport, revision ───────────── */

export async function getDashboard(learnerId: string) {
  const [activeSession] = await db
    .select({ id: learningSessions.id, state: learningSessions.state, topicId: learningSessions.topicId, lastChannel: learningSessions.lastChannel, lastActivityAt: learningSessions.lastActivityAt })
    .from(learningSessions)
    .where(and(eq(learningSessions.learnerId, learnerId), notInArray(learningSessions.state, ["completed", "abandoned"])))
    .orderBy(desc(learningSessions.lastActivityAt))
    .limit(1);
  const activeTopic = activeSession ? (await db.select().from(topics).where(eq(topics.id, activeSession.topicId)))[0] : null;

  const available = await db.select().from(topics).where(eq(topics.status, "available")).orderBy(asc(topics.sortOrder));
  const prog = await objectiveProgress(learnerId, available.map((t) => t.id));
  const allObjs = [...prog.values()].flat();

  const events = await db
    .select({ e: masteryEvents, label: learningObjectives.shortLabel })
    .from(masteryEvents)
    .innerJoin(learningObjectives, eq(learningObjectives.id, masteryEvents.objectiveId))
    .where(eq(masteryEvents.learnerId, learnerId))
    .orderBy(desc(masteryEvents.createdAt))
    .limit(5);

  const answers = await db
    .select({ isCorrect: assessmentAnswers.isCorrect })
    .from(assessmentAnswers)
    .where(eq(assessmentAnswers.learnerId, learnerId));

  const revision = await getRevisionItems(learnerId);
  const recommended = available
    .map((t) => ({ topic: t, objs: prog.get(t.id) ?? [] }))
    .find((x) => x.objs.some((o) => o.state !== "verified"));

  return {
    activeSession: activeSession && activeTopic ? { ...activeSession, topicTitle: activeTopic.title } : null,
    stats: {
      verified: allObjs.filter((o) => o.state === "verified").length,
      objectives: allObjs.length,
      answers: answers.length,
      accuracy: answers.length ? Math.round((answers.filter((a) => a.isCorrect).length / answers.length) * 100) : null,
    },
    topics: available.map((t) => ({ id: t.id, title: t.title, objs: prog.get(t.id) ?? [], percent: topicPercent(prog.get(t.id) ?? []) })),
    events: events.map((x) => ({ ...x.e, label: x.label })),
    revisionCount: revision.length,
    recommended: recommended ? { topicId: recommended.topic.id, title: recommended.topic.title } : null,
  };
}

export async function getPassport(learnerId: string) {
  const available = await db.select().from(topics).where(eq(topics.status, "available")).orderBy(asc(topics.sortOrder));
  const objs = await db
    .select()
    .from(learningObjectives)
    .where(inArray(learningObjectives.topicId, available.map((t) => t.id).concat("00000000-0000-0000-0000-000000000000")))
    .orderBy(asc(learningObjectives.sortOrder));
  const recs = await db.select().from(masteryRecords).where(eq(masteryRecords.learnerId, learnerId));
  const events = await db.select().from(masteryEvents).where(eq(masteryEvents.learnerId, learnerId)).orderBy(desc(masteryEvents.createdAt));
  const answers = await db
    .select({ a: assessmentAnswers, code: questions.code, stem: questions.stem })
    .from(assessmentAnswers)
    .innerJoin(questions, eq(questions.id, assessmentAnswers.questionId))
    .where(eq(assessmentAnswers.learnerId, learnerId))
    .orderBy(desc(assessmentAnswers.createdAt));
  const mis = await db.select().from(misconceptions);

  return available.map((t) => ({
    topic: t,
    objectives: objs
      .filter((o) => o.topicId === t.id)
      .map((o) => {
        const r = recs.find((x) => x.objectiveId === o.id);
        return {
          ...o,
          state: (r?.state ?? "not_started") as MasteryState,
          score: r?.score ?? 0,
          nextReviewAt: r?.nextReviewAt ?? null,
          rulesVersion: r?.rulesVersion ?? null,
          activeMisconceptions: (r?.activeMisconceptionIds ?? []).map((id) => mis.find((m) => m.id === id)?.label ?? id),
          events: events.filter((e) => e.objectiveId === o.id),
          answers: answers.filter((x) => x.a.objectiveId === o.id).map((x) => ({ ...x.a, code: x.code, stem: x.stem })),
        };
      }),
  }));
}

export async function getRevisionItems(learnerId: string) {
  const rows = await db
    .select({ r: masteryRecords, label: learningObjectives.shortLabel, statement: learningObjectives.statement, topicId: learningObjectives.topicId, topicTitle: topics.title })
    .from(masteryRecords)
    .innerJoin(learningObjectives, eq(learningObjectives.id, masteryRecords.objectiveId))
    .innerJoin(topics, eq(topics.id, learningObjectives.topicId))
    .where(eq(masteryRecords.learnerId, learnerId));
  const mis = await db.select({ id: misconceptions.id, label: misconceptions.label }).from(misconceptions);
  const now = Date.now();
  return rows
    .map((x) => {
      const due = x.r.state === "revision_due" || (x.r.state === "verified" && x.r.nextReviewAt && x.r.nextReviewAt.getTime() <= now);
      const weak = ["learning", "practising"].includes(x.r.state) || x.r.activeMisconceptionIds.length > 0;
      if (!due && !weak) return null;
      return {
        objectiveId: x.r.objectiveId,
        topicId: x.topicId,
        topicTitle: x.topicTitle,
        label: x.label,
        statement: x.statement,
        state: x.r.state as MasteryState,
        kind: due ? ("review_due" as const) : ("weak" as const),
        why: due
          ? "Verified earlier — a spaced review is due to keep it secure."
          : x.r.activeMisconceptionIds.length
            ? `Misconception to fix: ${x.r.activeMisconceptionIds.map((id) => mis.find((m) => m.id === id)?.label).join("; ")}`
            : "Not yet consistent — more practice will build mastery.",
      };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
}

export async function getUpcomingReviews(learnerId: string) {
  return db
    .select({ label: learningObjectives.shortLabel, nextReviewAt: masteryRecords.nextReviewAt })
    .from(masteryRecords)
    .innerJoin(learningObjectives, eq(learningObjectives.id, masteryRecords.objectiveId))
    .where(and(eq(masteryRecords.learnerId, learnerId), eq(masteryRecords.state, "verified")))
    .orderBy(asc(masteryRecords.nextReviewAt));
}
