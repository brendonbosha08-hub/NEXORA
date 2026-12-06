import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { assessmentAnswers, masteryEvents } from "@/server/db/schema";
import { harareDay } from "@/lib/streak";

export type TrendWeek = { start: string; label: string; answered: number; correct: number; verified: number };

/** Monday (Harare time) of the week a date falls in, as YYYY-MM-DD. */
export function weekStart(d: Date) {
  const day = harareDay(d);
  const t = new Date(`${day}T00:00:00Z`);
  const dow = (t.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(t.getTime() - dow * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Weekly progress for the trend charts, built only from saved evidence: answers per week, and how many
 * objectives were verified at the end of each week (replaying the learner's mastery events in order).
 */
export function buildTrend(
  answers: { createdAt: Date; isCorrect: boolean }[],
  events: { objectiveId: string; toState: string; createdAt: Date }[],
  now = new Date(),
  weeks = 8,
): TrendWeek[] {
  const last = weekStart(now);
  const starts = Array.from({ length: weeks }, (_, i) => new Date(new Date(`${last}T00:00:00Z`).getTime() - (weeks - 1 - i) * 7 * 86_400_000).toISOString().slice(0, 10));
  const state = new Map<string, string>();
  let e = 0;
  const sorted = [...events].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return starts.map((start, i) => {
    const end = i + 1 < starts.length ? starts[i + 1] : "9999-12-31";
    while (e < sorted.length && weekStart(sorted[e].createdAt) < end) {
      state.set(sorted[e].objectiveId, sorted[e].toState);
      e++;
    }
    const inWeek = answers.filter((a) => weekStart(a.createdAt) === start);
    const d = new Date(`${start}T00:00:00Z`);
    return {
      start,
      label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
      answered: inWeek.length,
      correct: inWeek.filter((a) => a.isCorrect).length,
      verified: [...state.values()].filter((s) => s === "verified" || s === "revision_due").length,
    };
  });
}

export async function getProgressTrend(learnerId: string, now = new Date()) {
  const [answers, events] = await Promise.all([
    db.select({ createdAt: assessmentAnswers.createdAt, isCorrect: assessmentAnswers.isCorrect }).from(assessmentAnswers).where(eq(assessmentAnswers.learnerId, learnerId)),
    db
      .select({ objectiveId: masteryEvents.objectiveId, toState: masteryEvents.toState, createdAt: masteryEvents.createdAt })
      .from(masteryEvents)
      .where(eq(masteryEvents.learnerId, learnerId))
      .orderBy(asc(masteryEvents.createdAt)),
  ]);
  return buildTrend(answers, events, now);
}
