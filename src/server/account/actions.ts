"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { authSessions, users } from "@/server/db/schema";
import { requireUser, SESSION_COOKIE } from "@/server/auth/session";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { rateLimit } from "@/server/platform/rate-limit";
import { audit } from "@/server/platform/audit";
import { deleteLearner } from "./data";
import { REPORT_REASONS, reportQuestion, resolveReports } from "./reports";
import { createHash } from "node:crypto";

export type AccountState = { error?: string; ok?: string } | undefined;

const isDemo = (kind: string) => kind !== "standard";

const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password.").max(128),
    next: z.string().min(8, "Use at least 8 characters.").max(128),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { message: "The new passwords don't match.", path: ["confirm"] });

export async function changePasswordAction(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const user = await requireUser();
  if (isDemo(user.accountKind)) return { error: "Demo accounts have no password." };
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!(await rateLimit(`password:${user.id}`, 6, 900))) return { error: "Too many attempts. Please wait 15 minutes." };
  const [u] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id));
  if (!(await verifyPassword(parsed.data.current, u.hash))) return { error: "Your current password isn't right." };
  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.next) }).where(eq(users.id, user.id));
  // sign out every other device; this one stays signed in
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  const mine = createHash("sha256").update(token).digest("hex");
  await db.delete(authSessions).where(and(eq(authSessions.userId, user.id), ne(authSessions.tokenHash, mine)));
  await audit("account.password_changed", { actorUserId: user.id });
  return { ok: "Password changed. Other devices have been signed out." };
}

export async function deleteAccountAction(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const user = await requireUser({ allowNotOnboarded: true });
  if (String(formData.get("confirmDelete") ?? "").trim().toUpperCase() !== "DELETE") return { error: "Type DELETE to confirm." };
  if (!isDemo(user.accountKind)) {
    if (!(await rateLimit(`delete:${user.id}`, 6, 900))) return { error: "Too many attempts. Please wait 15 minutes." };
    const [u] = await db.select({ hash: users.passwordHash }).from(users).where(eq(users.id, user.id));
    if (!(await verifyPassword(String(formData.get("password") ?? ""), u.hash))) return { error: "Your password isn't right." };
  }
  await deleteLearner(user.id);
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/");
}

const reportSchema = z.object({
  answerId: z.string().uuid(),
  reason: z.enum(Object.keys(REPORT_REASONS) as [keyof typeof REPORT_REASONS, ...(keyof typeof REPORT_REASONS)[]]),
  note: z.string().trim().max(500).optional(),
});

export async function reportQuestionAction(_prev: AccountState, formData: FormData): Promise<AccountState> {
  const user = await requireUser();
  const parsed = reportSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Choose what looks wrong." };
  if (!(await rateLimit(`report:${user.id}`, 20, 3600))) return { error: "You've sent a lot of reports. Please try again later." };
  const ok = await reportQuestion(user.id, parsed.data.answerId, parsed.data.reason, parsed.data.note || null);
  if (!ok) return { error: "We couldn't find that question." };
  return { ok: "Thanks — a reviewer will check this question. Your answer still counts as marked for now." };
}

export async function resolveReportsAction(formData: FormData) {
  const user = await requireUser();
  if (user.role === "learner" || isDemo(user.accountKind)) return; // demo teachers can look, not change
  const questionId = z.string().uuid().parse(formData.get("questionId"));
  const status = z.enum(["fixed", "not_a_problem"]).parse(formData.get("status"));
  await resolveReports(user.id, questionId, status);
  refresh();
}
