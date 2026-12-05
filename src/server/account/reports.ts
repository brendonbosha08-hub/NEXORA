import "server-only";
import { and, count, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { audit } from "@/server/platform/audit";

export const REPORT_REASONS = {
  wrong_answer: "The marked answer looks wrong",
  unclear: "The question is unclear",
  typo: "There's a typo or formatting problem",
  other: "Something else",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

/**
 * Records a learner's report about the question behind one of THEIR OWN answers. The question and
 * version come from the stored answer, never from the client. Reporting the same question twice
 * updates the first report.
 */
export async function reportQuestion(learnerId: string, answerId: string, reason: ReportReason, note: string | null) {
  const [a] = await db
    .select({ questionId: s.assessmentAnswers.questionId, version: s.assessmentAnswers.questionVersion, channel: s.assessmentAnswers.channel })
    .from(s.assessmentAnswers)
    .where(and(eq(s.assessmentAnswers.id, answerId), eq(s.assessmentAnswers.learnerId, learnerId)));
  if (!a) return false;
  const [row] = await db
    .insert(s.questionReports)
    .values({ questionId: a.questionId, questionVersion: a.version, reporterId: learnerId, reason, note, channel: a.channel })
    .onConflictDoUpdate({
      target: [s.questionReports.questionId, s.questionReports.reporterId],
      set: { reason, note, questionVersion: a.version, status: "open", resolvedAt: null },
    })
    .returning({ id: s.questionReports.id });
  await audit("question.reported", { actorUserId: learnerId, entity: "question_report", entityId: row.id, metadata: { reason } });
  return true;
}

/** Open reports grouped by question, for reviewers (teachers). Reporter identities are not shown. */
export async function openReports(limit = 20) {
  const grouped = await db
    .select({ questionId: s.questionReports.questionId, reports: count() })
    .from(s.questionReports)
    .where(eq(s.questionReports.status, "open"))
    .groupBy(s.questionReports.questionId)
    .orderBy(desc(count()))
    .limit(limit);
  if (!grouped.length) return [];
  const ids = grouped.map((g) => g.questionId);
  const qs = await db
    .select({ id: s.questions.id, code: s.questions.code, stem: s.questions.stem, version: s.questions.version, topic: s.topics.title })
    .from(s.questions)
    .innerJoin(s.learningObjectives, eq(s.learningObjectives.id, s.questions.objectiveId))
    .innerJoin(s.topics, eq(s.topics.id, s.learningObjectives.topicId))
    .where(inArray(s.questions.id, ids));
  const detail = await db
    .select({ questionId: s.questionReports.questionId, reason: s.questionReports.reason, note: s.questionReports.note, at: s.questionReports.createdAt })
    .from(s.questionReports)
    .where(and(eq(s.questionReports.status, "open"), inArray(s.questionReports.questionId, ids)))
    .orderBy(desc(s.questionReports.createdAt));
  return grouped.map((g) => {
    const q = qs.find((x) => x.id === g.questionId)!;
    const mine = detail.filter((d) => d.questionId === g.questionId);
    return {
      questionId: g.questionId,
      code: q.code,
      stem: q.stem,
      topic: q.topic,
      reports: g.reports,
      reasons: mine.map((d) => REPORT_REASONS[d.reason as ReportReason] ?? d.reason),
      notes: mine.map((d) => d.note).filter((n): n is string => !!n).slice(0, 3),
    };
  });
}

export async function resolveReports(reviewerId: string, questionId: string, status: "fixed" | "not_a_problem") {
  await db
    .update(s.questionReports)
    .set({ status, resolvedAt: new Date() })
    .where(and(eq(s.questionReports.questionId, questionId), eq(s.questionReports.status, "open")));
  await audit("question.reports_resolved", { actorUserId: reviewerId, entity: "question", entityId: questionId, metadata: { status } });
}
