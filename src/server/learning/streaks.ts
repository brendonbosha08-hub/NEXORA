import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { assessmentAnswers } from "@/server/db/schema";
import { computeStreak, harareDay } from "@/lib/streak";

/** Streak and today's answer count, computed from the learner's recorded answers (no separate counter to drift). */
export async function getStreak(learnerId: string) {
  const since = new Date(Date.now() - 400 * 86_400_000);
  const day = sql<string>`to_char(${assessmentAnswers.createdAt} at time zone 'Africa/Harare', 'YYYY-MM-DD')`;
  const rows = await db
    .select({ day, n: sql<number>`count(*)`.mapWith(Number) })
    .from(assessmentAnswers)
    .where(and(eq(assessmentAnswers.learnerId, learnerId), gte(assessmentAnswers.createdAt, since)))
    .groupBy(day);
  const today = harareDay();
  return { ...computeStreak(rows.map((r) => r.day), today), answersToday: rows.find((r) => r.day === today)?.n ?? 0 };
}
