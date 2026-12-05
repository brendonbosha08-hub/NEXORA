import "server-only";
import { count, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { assessmentAnswers, consentRecords, learnerProfiles, learningSessions } from "@/server/db/schema";

export async function getProfile(userId: string) {
  const [profile] = await db.select().from(learnerProfiles).where(eq(learnerProfiles.userId, userId));
  const consents = await db.select().from(consentRecords).where(eq(consentRecords.userId, userId));
  const [answers] = await db.select({ n: count() }).from(assessmentAnswers).where(eq(assessmentAnswers.learnerId, userId));
  const [sessions] = await db.select({ n: count() }).from(learningSessions).where(eq(learningSessions.learnerId, userId));
  return { profile, consents, answerCount: answers.n, sessionCount: sessions.n };
}
