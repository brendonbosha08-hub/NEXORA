import "server-only";
import { and, asc, count, desc, eq, inArray, isNull, max, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import * as s from "@/server/db/schema";

/**
 * Teacher view: aggregates the evidence the learning engine already records for the learners in a
 * class. Nothing here is estimated by AI: every count is a row in assessment_answers,
 * misconception_evidence or mastery_records.
 */

export async function teacherClasses(teacherId: string) {
  return db
    .select({ id: s.classes.id, name: s.classes.name, joinCode: s.classes.joinCode, isSample: s.classes.isSample, members: count(s.classMembers.learnerId) })
    .from(s.classTeachers)
    .innerJoin(s.classes, eq(s.classes.id, s.classTeachers.classId))
    .leftJoin(s.classMembers, eq(s.classMembers.classId, s.classes.id))
    .where(eq(s.classTeachers.teacherId, teacherId))
    .groupBy(s.classes.id)
    .orderBy(asc(s.classes.createdAt));
}

export type ClassInsights = NonNullable<Awaited<ReturnType<typeof getClassInsights>>>;

export async function getClassInsights(teacherId: string, classId: string) {
  const [cls] = await db
    .select({ id: s.classes.id, name: s.classes.name, joinCode: s.classes.joinCode, isSample: s.classes.isSample })
    .from(s.classTeachers)
    .innerJoin(s.classes, eq(s.classes.id, s.classTeachers.classId))
    .where(and(eq(s.classTeachers.teacherId, teacherId), eq(s.classTeachers.classId, classId)));
  if (!cls) return null; // not this teacher's class

  const members = await db
    .select({ id: s.users.id, name: s.users.displayName, kind: s.users.accountKind })
    .from(s.classMembers)
    .innerJoin(s.users, eq(s.users.id, s.classMembers.learnerId))
    .where(and(eq(s.classMembers.classId, classId), isNull(s.users.deletedAt)))
    .orderBy(asc(s.users.displayName));
  const ids = members.map((m) => m.id);
  const none = ["00000000-0000-0000-0000-000000000000"];
  const inClass = ids.length ? ids : none;

  /* ── misconception map ── */
  const evidence = await db
    .select({
      misconceptionId: s.misconceptionEvidence.misconceptionId,
      learners: sql<number>`count(distinct ${s.misconceptionEvidence.learnerId})`.mapWith(Number),
      times: count(),
    })
    .from(s.misconceptionEvidence)
    .where(inArray(s.misconceptionEvidence.learnerId, inClass))
    .groupBy(s.misconceptionEvidence.misconceptionId);

  const mastery = await db
    .select({ learnerId: s.masteryRecords.learnerId, objectiveId: s.masteryRecords.objectiveId, state: s.masteryRecords.state, active: s.masteryRecords.activeMisconceptionIds })
    .from(s.masteryRecords)
    .where(inArray(s.masteryRecords.learnerId, inClass));
  const stillActive = new Map<string, Set<string>>();
  for (const r of mastery)
    for (const m of r.active) {
      if (!stillActive.has(m)) stillActive.set(m, new Set());
      stillActive.get(m)!.add(r.learnerId);
    }

  const miscIds = evidence.map((e) => e.misconceptionId);
  const miscRows = miscIds.length
    ? await db
        .select({
          id: s.misconceptions.id,
          label: s.misconceptions.label,
          description: s.misconceptions.description,
          objective: s.learningObjectives.shortLabel,
          topic: s.topics.title,
          subject: s.subjects.name,
        })
        .from(s.misconceptions)
        .innerJoin(s.learningObjectives, eq(s.learningObjectives.id, s.misconceptions.objectiveId))
        .innerJoin(s.topics, eq(s.topics.id, s.learningObjectives.topicId))
        .innerJoin(s.subjects, eq(s.subjects.id, s.topics.subjectId))
        .where(inArray(s.misconceptions.id, miscIds))
    : [];
  const reteach = miscIds.length
    ? await db
        .select({ misconceptionId: s.contentChunks.misconceptionId, title: s.contentChunks.title })
        .from(s.contentChunks)
        .where(and(eq(s.contentChunks.kind, "remediation"), inArray(s.contentChunks.misconceptionId, miscIds)))
    : [];

  const misconceptions = evidence
    .map((e) => {
      const m = miscRows.find((r) => r.id === e.misconceptionId)!;
      const active = stillActive.get(e.misconceptionId)?.size ?? 0;
      return {
        id: e.misconceptionId,
        label: m.label,
        description: m.description,
        where: `${m.subject} · ${m.topic} · ${m.objective}`,
        subject: m.subject,
        learners: e.learners,
        times: e.times,
        stillActive: active,
        resolved: Math.max(0, e.learners - active),
        percent: members.length ? Math.round((e.learners / members.length) * 100) : 0,
        reteach: reteach.find((r) => r.misconceptionId === e.misconceptionId)?.title ?? null,
      };
    })
    .sort((a, b) => b.stillActive - a.stillActive || b.learners - a.learners);

  /* ── objectives ── */
  const objectives = await db
    .select({ id: s.learningObjectives.id, label: s.learningObjectives.shortLabel, topic: s.topics.title, subject: s.subjects.name })
    .from(s.learningObjectives)
    .innerJoin(s.topics, eq(s.topics.id, s.learningObjectives.topicId))
    .innerJoin(s.subjects, eq(s.subjects.id, s.topics.subjectId))
    .where(eq(s.topics.status, "available"))
    .orderBy(asc(s.subjects.sortOrder), asc(s.topics.sortOrder), asc(s.learningObjectives.sortOrder));
  const objectiveRows = objectives.map((o) => {
    const rows = mastery.filter((r) => r.objectiveId === o.id);
    const by = (states: string[]) => rows.filter((r) => states.includes(r.state)).length;
    return {
      ...o,
      verified: by(["verified", "revision_due"]),
      onTheWay: by(["provisional", "practising"]),
      learning: by(["learning", "diagnosing"]),
      notStarted: members.length - rows.filter((r) => r.state !== "not_started").length,
    };
  });

  /* ── learners ── */
  const answerStats = await db
    .select({
      learnerId: s.assessmentAnswers.learnerId,
      answers: count(),
      correct: sql<number>`count(*) filter (where ${s.assessmentAnswers.isCorrect})`.mapWith(Number),
      lastAt: max(s.assessmentAnswers.createdAt),
    })
    .from(s.assessmentAnswers)
    .where(inArray(s.assessmentAnswers.learnerId, inClass))
    .groupBy(s.assessmentAnswers.learnerId);
  const learners = members
    .map((m) => {
      const a = answerStats.find((x) => x.learnerId === m.id);
      const rows = mastery.filter((r) => r.learnerId === m.id);
      const active = new Set(rows.flatMap((r) => r.active));
      const accuracy = a?.answers ? Math.round((a.correct / a.answers) * 100) : null;
      const verified = rows.filter((r) => r.state === "verified" || r.state === "revision_due").length;
      const needsSupport = active.size >= 2 || (accuracy !== null && a!.answers >= 5 && accuracy < 55);
      return {
        id: m.id,
        name: m.name,
        kind: m.kind,
        answers: a?.answers ?? 0,
        accuracy,
        verified,
        activeMisconceptions: miscRows.filter((r) => active.has(r.id)).map((r) => r.label),
        lastAt: a?.lastAt ?? null,
        needsSupport,
      };
    })
    .sort((x, y) => Number(y.needsSupport) - Number(x.needsSupport) || (x.accuracy ?? 101) - (y.accuracy ?? 101));

  const totals = {
    learners: members.length,
    simulated: members.filter((m) => m.kind === "simulated").length,
    answers: answerStats.reduce((n, a) => n + a.answers, 0),
    misconceptionsCaught: evidence.reduce((n, e) => n + e.times, 0),
    resolved: misconceptions.reduce((n, m) => n + m.resolved, 0),
    verified: objectiveRows.reduce((n, o) => n + o.verified, 0),
    objectiveSlots: objectiveRows.length * members.length,
  };

  const top = misconceptions.find((m) => m.stillActive > 0);
  const plan = top
    ? {
        label: top.label,
        where: top.where,
        learners: top.stillActive,
        reteach: top.reteach,
        names: learners.filter((l) => l.activeMisconceptions.includes(top.label)).map((l) => l.name),
      }
    : null;

  return { cls, totals, misconceptions, objectives: objectiveRows, learners, plan };
}

/** Recent learning activity of a class, newest first, for the live feed. */
export async function classActivity(teacherId: string, classId: string, limit = 8) {
  const [ok] = await db
    .select({ id: s.classTeachers.classId })
    .from(s.classTeachers)
    .where(and(eq(s.classTeachers.teacherId, teacherId), eq(s.classTeachers.classId, classId)));
  if (!ok) return [];
  return db
    .select({ name: s.users.displayName, kind: s.users.accountKind, toState: s.masteryEvents.toState, objective: s.learningObjectives.shortLabel, reason: s.masteryEvents.reason, at: s.masteryEvents.createdAt })
    .from(s.masteryEvents)
    .innerJoin(s.classMembers, and(eq(s.classMembers.learnerId, s.masteryEvents.learnerId), eq(s.classMembers.classId, classId)))
    .innerJoin(s.users, eq(s.users.id, s.masteryEvents.learnerId))
    .innerJoin(s.learningObjectives, eq(s.learningObjectives.id, s.masteryEvents.objectiveId))
    .orderBy(desc(s.masteryEvents.createdAt))
    .limit(limit);
}
