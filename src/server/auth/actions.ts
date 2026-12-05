"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { consentRecords, learnerProfiles, users } from "@/server/db/schema";
import { createSession, destroySession, requireUser } from "./session";
import { DUMMY_HASH, hashPassword, verifyPassword } from "./password";
import { rateLimit } from "@/server/platform/rate-limit";
import { audit } from "@/server/platform/audit";

/** `values` echoes non-secret fields so a form keeps them after a failed submit (React resets forms). */
export type FormState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> } | undefined;

function keep(formData: FormData, fields: string[]) {
  return Object.fromEntries(fields.map((f) => [f, String(formData.get(f) ?? "")]));
}

const CONSENT_VERSION = "2026-12-pilot";

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, "Use 3–24 letters, numbers or underscores (no spaces).");

const registerSchema = z
  .object({
    displayName: z.string().trim().min(1, "Enter your first name.").max(40),
    username: usernameSchema,
    password: z.string().min(8, "Use at least 8 characters.").max(128),
    ageBand: z.enum(["13-15", "16-17", "18+"], { message: "Choose your age group." }),
    acceptTerms: z.literal("on", { message: "You need to accept the terms and privacy notice." }),
    guardianName: z.string().trim().max(80).optional(),
    guardianConsent: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.ageBand === "13-15") {
      if (!v.guardianName) ctx.addIssue({ code: "custom", path: ["guardianName"], message: "A parent or guardian's name is needed." });
      if (v.guardianConsent !== "on")
        ctx.addIssue({ code: "custom", path: ["guardianConsent"], message: "A parent or guardian must agree." });
    }
  });

function fieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const k = String(issue.path[0] ?? "form");
    if (!out[k]) out[k] = issue.message;
  }
  return out;
}

async function clientKey() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? "local").trim();
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = keep(formData, ["displayName", "username", "ageBand", "guardianName"]);
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const v = parsed.data;

  if (!(await rateLimit(`register:${await clientKey()}`, 10, 3600)))
    return { error: "Too many accounts created from this connection. Please try again later.", values };

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.username, v.username)).limit(1);
  if (existing.length) return { fieldErrors: { username: "That username is taken. Try another." }, values };

  const passwordHash = await hashPassword(v.password);
  const userId = await db.transaction(async (tx) => {
    const [u] = await tx
      .insert(users)
      .values({ username: v.username, displayName: v.displayName, passwordHash })
      .returning({ id: users.id });
    await tx.insert(learnerProfiles).values({ userId: u.id, ageBand: v.ageBand });
    const base = { userId: u.id, version: CONSENT_VERSION, granted: true };
    await tx.insert(consentRecords).values([
      { ...base, consentType: "terms", grantedBy: "self" },
      { ...base, consentType: "privacy", grantedBy: "self" },
      ...(v.ageBand === "13-15"
        ? [{ ...base, consentType: "guardian", grantedBy: "guardian", guardianName: v.guardianName ?? null }]
        : []),
    ]);
    await audit("user.registered", { actorUserId: u.id, entity: "user", entityId: u.id }, tx);
    return u.id;
  });

  await createSession(userId);
  redirect("/onboarding");
}

const signInSchema = z.object({ username: usernameSchema, password: z.string().min(1, "Enter your password.").max(128) });

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = keep(formData, ["username"]);
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const { username, password } = parsed.data;

  const ip = await clientKey();
  const allowed =
    (await rateLimit(`signin:user:${username}`, 8, 900)) && (await rateLimit(`signin:ip:${ip}`, 30, 900));
  if (!allowed) {
    await audit("auth.rate_limited", { metadata: { username } });
    return { error: "Too many sign-in attempts. Please wait 15 minutes and try again.", values };
  }

  const [u] = await db
    .select({ id: users.id, hash: users.passwordHash, deletedAt: users.deletedAt })
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  const ok = await verifyPassword(password, u?.hash ?? DUMMY_HASH);
  if (!u || !ok || u.deletedAt) {
    await audit("auth.sign_in_failed", { metadata: { username } });
    return { error: "That username and password don't match.", values };
  }
  await createSession(u.id);
  await audit("auth.signed_in", { actorUserId: u.id });
  redirect("/dashboard");
}

export async function signOutAction() {
  await destroySession();
  redirect("/");
}

const onboardingSchema = z.object({
  form: z.coerce.number().int().min(3).max(4),
  preferredLanguage: z.enum(["en", "sn", "nd"]),
  goals: z.array(z.string().max(40)).max(5),
  confidencePhysics: z.coerce.number().int().min(1).max(5),
  confidenceMathematics: z.coerce.number().int().min(1).max(5),
  studyPreference: z.enum(["examples_first", "explanation_first", "practice_first"]),
});

export async function onboardingAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser({ allowNotOnboarded: true });
  const parsed = onboardingSchema.safeParse({
    ...Object.fromEntries(formData),
    goals: formData.getAll("goals"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  await db
    .update(learnerProfiles)
    .set({
      form: v.form,
      preferredLanguage: v.preferredLanguage,
      goals: v.goals,
      confidence: { physics: v.confidencePhysics, mathematics: v.confidenceMathematics },
      studyPreference: v.studyPreference,
      onboardingCompletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(learnerProfiles.userId, user.id));
  await audit("profile.onboarded", { actorUserId: user.id });
  redirect("/dashboard");
}

const settingsSchema = z.object({
  displayName: z.string().trim().min(1).max(40),
  form: z.coerce.number().int().min(3).max(4),
  preferredLanguage: z.enum(["en", "sn", "nd"]),
});

export async function updateSettingsAction(_prev: FormState, formData: FormData): Promise<FormState & { saved?: boolean }> {
  const user = await requireUser();
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  await db.transaction(async (tx) => {
    await tx.update(users).set({ displayName: parsed.data.displayName }).where(eq(users.id, user.id));
    await tx
      .update(learnerProfiles)
      .set({ form: parsed.data.form, preferredLanguage: parsed.data.preferredLanguage, updatedAt: new Date() })
      .where(eq(learnerProfiles.userId, user.id));
    await audit("profile.updated", { actorUserId: user.id }, tx);
  });
  return { saved: true };
}
