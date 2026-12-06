import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { audit } from "@/server/platform/audit";

/**
 * Everything NEXORA stores about a learner, as one JSON document they can download (blueprint:
 * account and data controls). Secrets are left out: the password hash, session tokens and the keyed
 * WhatsApp hashes (which are not the phone number and mean nothing outside NEXORA).
 */
export async function exportLearnerData(userId: string) {
  const [user] = await db
    .select({ id: s.users.id, username: s.users.username, displayName: s.users.displayName, role: s.users.role, accountKind: s.users.accountKind, createdAt: s.users.createdAt })
    .from(s.users)
    .where(eq(s.users.id, userId));
  const [profile] = await db.select().from(s.learnerProfiles).where(eq(s.learnerProfiles.userId, userId));
  const consents = await db.select().from(s.consentRecords).where(eq(s.consentRecords.userId, userId));
  const signIns = await db
    .select({ createdAt: s.authSessions.createdAt, expiresAt: s.authSessions.expiresAt, device: s.authSessions.userAgent })
    .from(s.authSessions)
    .where(eq(s.authSessions.userId, userId));
  const [wa] = await db
    .select({ channel: s.channelLinks.channel, linkedAt: s.channelLinks.linkedAt, lastMessageAt: s.channelLinks.lastInboundAt })
    .from(s.channelLinks)
    .where(eq(s.channelLinks.userId, userId));
  const sessions = await db.select().from(s.learningSessions).where(eq(s.learningSessions.learnerId, userId));
  const plans = sessions.length ? await db.select().from(s.lessonPlans).where(inArray(s.lessonPlans.sessionId, sessions.map((x) => x.id))) : [];
  const answers = await db
    .select({ answer: s.assessmentAnswers, question: s.questions.code })
    .from(s.assessmentAnswers)
    .innerJoin(s.questions, eq(s.questions.id, s.assessmentAnswers.questionId))
    .where(eq(s.assessmentAnswers.learnerId, userId));
  const misconceptions = await db
    .select({ evidence: s.misconceptionEvidence, misconception: s.misconceptions.code, label: s.misconceptions.label })
    .from(s.misconceptionEvidence)
    .innerJoin(s.misconceptions, eq(s.misconceptions.id, s.misconceptionEvidence.misconceptionId))
    .where(eq(s.misconceptionEvidence.learnerId, userId));
  const mastery = await db
    .select({ record: s.masteryRecords, objective: s.learningObjectives.code })
    .from(s.masteryRecords)
    .innerJoin(s.learningObjectives, eq(s.learningObjectives.id, s.masteryRecords.objectiveId))
    .where(eq(s.masteryRecords.learnerId, userId));
  const masteryEvents = await db.select().from(s.masteryEvents).where(eq(s.masteryEvents.learnerId, userId));
  const classes = await db
    .select({ name: s.classes.name, joinedAt: s.classMembers.joinedAt })
    .from(s.classMembers)
    .innerJoin(s.classes, eq(s.classes.id, s.classMembers.classId))
    .where(eq(s.classMembers.learnerId, userId));
  const reports = await db
    .select({ question: s.questions.code, reason: s.questionReports.reason, note: s.questionReports.note, status: s.questionReports.status, createdAt: s.questionReports.createdAt })
    .from(s.questionReports)
    .innerJoin(s.questions, eq(s.questions.id, s.questionReports.questionId))
    .where(eq(s.questionReports.reporterId, userId));
  const [reminders] = await db.select({ enabled: s.reminderPreferences.enabled, updatedAt: s.reminderPreferences.updatedAt }).from(s.reminderPreferences).where(eq(s.reminderPreferences.userId, userId));
  const reminderDevices = await db
    .select({ device: s.pushSubscriptions.userAgent, addedAt: s.pushSubscriptions.createdAt, lastSentAt: s.pushSubscriptions.lastSentAt })
    .from(s.pushSubscriptions)
    .where(eq(s.pushSubscriptions.userId, userId));
  const activity = await db
    .select({ action: s.auditEvents.action, at: s.auditEvents.createdAt })
    .from(s.auditEvents)
    .where(eq(s.auditEvents.actorUserId, userId));

  await audit("account.data_exported", { actorUserId: userId });
  return {
    about: "Everything NEXORA stores about you. Passwords, sign-in tokens and protected WhatsApp references are not included.",
    exportedAt: new Date().toISOString(),
    account: user,
    profile,
    consents,
    signIns,
    whatsapp: wa ?? null,
    classes,
    learningSessions: sessions,
    lessonPlans: plans,
    answers: answers.map((a) => ({ ...a.answer, questionCode: a.question })),
    misconceptionEvidence: misconceptions.map((m) => ({ ...m.evidence, misconceptionCode: m.misconception, label: m.label })),
    mastery: mastery.map((m) => ({ ...m.record, objectiveCode: m.objective })),
    masteryEvents,
    questionReports: reports,
    reminders: { enabled: reminders?.enabled ?? false, updatedAt: reminders?.updatedAt ?? null, devices: reminderDevices },
    activityLog: activity,
  };
}

/**
 * Permanently deletes a learner. Every table holding their data cascades from users; their audit
 * entries are kept only as anonymous counts (the actor is removed). Their question reports stay for
 * reviewers but no longer point to them.
 */
export async function deleteLearner(userId: string) {
  await db.transaction(async (tx) => {
    await tx.update(s.auditEvents).set({ actorUserId: null }).where(eq(s.auditEvents.actorUserId, userId));
    await tx.delete(s.users).where(eq(s.users.id, userId));
    await audit("account.deleted", { entity: "user" }, tx);
  });
}
