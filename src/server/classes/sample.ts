import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, lt } from "drizzle-orm";
import { db } from "@/server/db/client";
import * as s from "@/server/db/schema";
import { continueSession, startSession, submitAnswer } from "@/server/learning/engine";
import { getSessionView } from "@/server/learning/queries";

/**
 * The shared expo SAMPLE CLASS. Its simulated learners are driven through the REAL learning engine
 * (the same code a learner's taps go through), so every number on the teacher dashboard comes from
 * genuine evidence rows. They are labelled "simulated" everywhere they appear. Demo learners join
 * this class too, so a judge's own answers show up in the teacher view.
 */
export const SAMPLE_CLASS_CODE = "DEMO4B";
export const SAMPLE_SIMULATED_COUNT = 12;
export const SAMPLE_CLASS_NAME = "Form 4B · Expo sample class";
/** bump to rebuild the simulated learners */
const SAMPLE_VERSION = "2026-12-sample-1";

export type Persona = {
  name: string;
  /** probability of answering correctly when no misconception applies */
  skill: number;
  /** misconception codes this learner holds; they pick the matching distractor the first time(s) */
  holds: string[];
  /** stop after this many answers per topic (unfinished work looks real) */
  stamina: number;
};

const PERSONAS: Persona[] = [
  { name: "Tariro M.", skill: 0.9, holds: [], stamina: 40 },
  { name: "Tinashe C.", skill: 0.75, holds: ["PHYS.N2L.FORCE_FOR_MOTION", "MATH.LIN.SIGN_MOVE"], stamina: 40 },
  { name: "Rutendo N.", skill: 0.7, holds: ["PHYS.N2L.FORCE_FOR_MOTION", "MATH.LIN.BRACKET_PARTIAL"], stamina: 30 },
  { name: "Kudzai D.", skill: 0.55, holds: ["PHYS.N2L.FORCE_FOR_MOTION", "PHYS.N2L.MASS_ACCEL_DIRECT", "MATH.LIN.SIGN_MOVE"], stamina: 25 },
  { name: "Nyasha P.", skill: 0.85, holds: ["MATH.LIN.ANSWERS_TOTAL"], stamina: 40 },
  { name: "Tatenda Z.", skill: 0.6, holds: ["PHYS.N2L.FORCE_FOR_MOTION", "MATH.LIN.SAME_OPERATION", "MATH.LIN.SIGN_MOVE"], stamina: 20 },
  { name: "Chiedza K.", skill: 0.8, holds: ["PHYS.N2L.UNIT_GRAMS"], stamina: 35 },
  { name: "Farai S.", skill: 0.5, holds: ["PHYS.N2L.FORCE_FOR_MOTION", "MATH.LIN.SIGN_MOVE", "MATH.LIN.REVERSED_RELATION"], stamina: 18 },
  { name: "Sipho N.", skill: 0.75, holds: ["MATH.LIN.SIGN_MOVE", "PHYS.N2L.FORMULA_REARRANGE"], stamina: 30 },
  { name: "Ruvimbo T.", skill: 0.65, holds: ["PHYS.N2L.FORCE_FOR_MOTION", "MATH.LIN.BRACKET_PARTIAL"], stamina: 22 },
  { name: "Takudzwa H.", skill: 0.9, holds: ["PHYS.N2L.MASS_ACCEL_DIRECT"], stamina: 40 },
  { name: "Mufaro G.", skill: 0.45, holds: ["PHYS.N2L.FORCE_FOR_MOTION", "MATH.LIN.DIVIDE_FIRST", "MATH.LIN.SIGN_MOVE"], stamina: 15 },
];

/** Small deterministic PRNG so the sample class is the same on every rebuild. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Plays one topic for a simulated learner through the real engine. */
export async function play(learnerId: string, topicId: string, p: Persona, rand: () => number) {
  const sessionId = await startSession(learnerId, topicId);
  const misc = await db.select({ id: s.misconceptions.id, code: s.misconceptions.code }).from(s.misconceptions);
  const codeOf = new Map(misc.map((m) => [m.id, m.code]));
  const timesShown = new Map<string, number>();
  let answers = 0;
  for (let step = 0; step < 120 && answers < p.stamina; step++) {
    const v = await getSessionView(learnerId, sessionId);
    if (!v || v.view === "completed") return;
    if (v.view !== "question") {
      await continueSession(learnerId, sessionId);
      continue;
    }
    const [q] = await db.select().from(s.questions).where(eq(s.questions.id, v.question.id));
    // a held misconception shows up the first two times it is tested; remediation then usually fixes it
    const pickMisconception = (code: string) => {
      if (!p.holds.includes(code)) return false;
      const n = timesShown.get(code) ?? 0;
      timesShown.set(code, n + 1);
      return n < 2 || rand() < 0.15;
    };
    let input: { optionId?: string; value?: string };
    if (q.type === "mcq") {
      const opts = await db.select().from(s.questionOptions).where(eq(s.questionOptions.questionId, q.id));
      const held = opts.find((o) => o.misconceptionId && pickMisconception(codeOf.get(o.misconceptionId) ?? ""));
      const correct = opts.find((o) => o.isCorrect)!;
      const wrong = opts.filter((o) => !o.isCorrect && !o.misconceptionId);
      const pick = held ?? (rand() < p.skill || !wrong.length ? correct : wrong[Math.floor(rand() * wrong.length)]);
      input = { optionId: pick.id };
    } else {
      const key = q.numericKey!;
      const held = key.commonErrors?.find((e) => pickMisconception(e.misconception));
      const value = held ? held.value : rand() < p.skill ? key.value : key.value + 1 + Math.floor(rand() * 5);
      input = { value: String(Math.round(value * 1000) / 1000) };
    }
    await submitAnswer(learnerId, sessionId, { questionId: q.id, clientAnswerId: randomUUID(), ...input });
    answers++;
  }
}

/** Finds or creates the sample class row (without learners). */
export async function sampleClassId(): Promise<string> {
  const [existing] = await db.select({ id: s.classes.id }).from(s.classes).where(eq(s.classes.joinCode, SAMPLE_CLASS_CODE));
  if (existing) return existing.id;
  const [row] = await db
    .insert(s.classes)
    .values({ name: SAMPLE_CLASS_NAME, joinCode: SAMPLE_CLASS_CODE, isSample: true })
    .onConflictDoNothing()
    .returning({ id: s.classes.id });
  if (row) return row.id;
  const [again] = await db.select({ id: s.classes.id }).from(s.classes).where(eq(s.classes.joinCode, SAMPLE_CLASS_CODE));
  return again.id;
}

const marker = `sim_${SAMPLE_VERSION}`.slice(0, 24);

async function isBuilt() {
  const sims = await db.select({ username: s.users.username }).from(s.users).where(eq(s.users.accountKind, "simulated"));
  return sims.length >= PERSONAS.length && sims.every((u) => u.username.startsWith(marker));
}

/**
 * Builds (or rebuilds after a version bump) the simulated learners of the sample class. Idempotent and
 * safe to call concurrently: one caller claims the build (a row in integration_events), others return.
 * Called in the background after a demo starts, so it never slows a deploy or a page.
 */
export async function ensureSampleClass(log: (m: string) => void = () => {}) {
  const classId = await sampleClassId();
  if (await isBuilt()) {
    log("sample class already built");
    return classId;
  }
  const claimKey = { provider: "nexora", eventId: `sample-class:${SAMPLE_VERSION}` };
  // a claim older than 10 minutes is treated as a crashed build and taken over
  await db
    .delete(s.integrationEvents)
    .where(and(eq(s.integrationEvents.provider, claimKey.provider), eq(s.integrationEvents.eventId, claimKey.eventId), lt(s.integrationEvents.receivedAt, new Date(Date.now() - 10 * 60_000))));
  const [claim] = await db
    .insert(s.integrationEvents)
    .values({ ...claimKey, kind: "sample_class_build", status: "received" })
    .onConflictDoNothing()
    .returning({ id: s.integrationEvents.id });
  if (!claim) {
    log("another build is running");
    return classId;
  }
  try {
    const sims = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.accountKind, "simulated"));
    if (sims.length) await db.delete(s.users).where(inArray(s.users.id, sims.map((u) => u.id)));
    const available = await db.select().from(s.topics).where(eq(s.topics.status, "available"));
    // learners are independent, so build a few at a time
    for (let i = 0; i < PERSONAS.length; i += 4)
      await Promise.all(PERSONAS.slice(i, i + 4).map((p, j) => buildOne(classId, available, p, i + j, log)));
    await db.update(s.integrationEvents).set({ status: "processed", processedAt: new Date() }).where(eq(s.integrationEvents.id, claim.id));
  } catch (err) {
    await db.delete(s.integrationEvents).where(eq(s.integrationEvents.id, claim.id));
    throw err;
  }
  return classId;
}

async function buildOne(classId: string, available: { id: string }[], p: Persona, i: number, log: (m: string) => void) {
  {
    const rand = rng(1000 + i);
    const [u] = await db
      .insert(s.users)
      .values({
        username: `${marker}_${i}`,
        displayName: p.name,
        passwordHash: "!simulated-no-login",
        accountKind: "simulated",
      })
      .returning({ id: s.users.id });
    await db.insert(s.learnerProfiles).values({ userId: u.id, ageBand: "16-17", form: 4, onboardingCompletedAt: new Date() });
    await db.insert(s.classMembers).values({ classId, learnerId: u.id }).onConflictDoNothing();
    for (const t of available) await play(u.id, t.id, p, rand);
    log(`simulated ${p.name}`);
  }
}
