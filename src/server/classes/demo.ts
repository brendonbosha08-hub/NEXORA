import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import { db } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { audit } from "@/server/platform/audit";
import { play, rng, sampleClassId } from "./sample";

/**
 * One-tap expo demo. Every tap creates a FRESH, separate account (judges never see each other's
 * answers), with no password: it can only be used through the session cookie it was created with.
 * Demo accounts and everything they recorded are deleted after DEMO_TTL_HOURS.
 */
export const DEMO_TTL_HOURS = 24;
const CONSENT_VERSION = "2026-12-pilot-demo";

export async function deleteExpiredDemos() {
  const cutoff = new Date(Date.now() - DEMO_TTL_HOURS * 3600_000);
  const gone = await db
    .delete(s.users)
    .where(and(eq(s.users.accountKind, "demo"), lt(s.users.createdAt, cutoff)))
    .returning({ id: s.users.id });
  return gone.length;
}

/**
 * Gives a new demo learner some real history, so the dashboard, Mastery Passport and streak are not
 * empty: a confident learner works through the start of Linear equations via the real engine.
 * Physics is left untouched for the live diagnostic (the blueprint's demo script).
 */
async function preload(learnerId: string) {
  const [maths] = await db.select({ id: s.topics.id }).from(s.topics).where(and(eq(s.topics.code, "MATH.ALG.LINEAR"), eq(s.topics.status, "available")));
  if (!maths) return;
  await play(learnerId, maths.id, { name: "demo", skill: 1, holds: [], stamina: 11 }, rng(7));
}

export async function createDemoAccount(kind: "learner" | "teacher"): Promise<string> {
  await deleteExpiredDemos();
  const classId = await sampleClassId();
  const id = await db.transaction(async (tx) => {
    const [u] = await tx
      .insert(s.users)
      .values({
        username: `demo_${randomBytes(5).toString("hex")}`,
        displayName: kind === "teacher" ? "Demo teacher" : "Demo learner",
        // not a scrypt hash, so no password can ever match: the account is reachable only via its session
        passwordHash: "!demo-no-password",
        role: kind === "teacher" ? "teacher" : "learner",
        accountKind: "demo",
      })
      .returning({ id: s.users.id });
    await tx.insert(s.learnerProfiles).values({
      userId: u.id,
      ageBand: "18+",
      form: 4,
      goals: ["Pass O-Level"],
      studyPreference: "examples_first",
      onboardingCompletedAt: new Date(),
    });
    const base = { userId: u.id, version: CONSENT_VERSION, granted: true, grantedBy: "self" };
    await tx.insert(s.consentRecords).values([
      { ...base, consentType: "terms" },
      { ...base, consentType: "privacy" },
    ]);
    if (kind === "teacher") await tx.insert(s.classTeachers).values({ classId, teacherId: u.id });
    else await tx.insert(s.classMembers).values({ classId, learnerId: u.id });
    await audit("demo.started", { actorUserId: u.id, entity: "user", entityId: u.id, metadata: { kind } }, tx);
    return u.id;
  });
  if (kind === "learner") await preload(id);
  return id;
}
