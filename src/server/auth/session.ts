import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/server/db/client";
import { authSessions, learnerProfiles, users } from "@/server/db/schema";

export const SESSION_COOKIE = "nexora_session";
const SESSION_DAYS = 14;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Creates a server-side session and sets an httpOnly cookie holding only a random token. */
export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const ua = (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  await db.insert(authSessions).values({ userId, tokenHash: hashToken(token), expiresAt, userAgent: ua });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(authSessions).where(eq(authSessions.tokenHash, hashToken(token)));
  jar.delete(SESSION_COOKIE);
}

export type CurrentUser = {
  id: string;
  username: string;
  displayName: string;
  role: "learner" | "teacher" | "admin";
  /** standard | demo | simulated */
  accountKind: string;
  onboarded: boolean;
  form: number | null;
  preferredLanguage: "en" | "sn" | "nd";
};

/** Data Access Layer entry point: returns the signed-in user, or null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      accountKind: users.accountKind,
      onboardedAt: learnerProfiles.onboardingCompletedAt,
      form: learnerProfiles.form,
      preferredLanguage: learnerProfiles.preferredLanguage,
    })
    .from(authSessions)
    .innerJoin(users, eq(users.id, authSessions.userId))
    .leftJoin(learnerProfiles, eq(learnerProfiles.userId, users.id))
    .where(
      and(eq(authSessions.tokenHash, hashToken(token)), gt(authSessions.expiresAt, new Date()), isNull(users.deletedAt)),
    )
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: row.role,
    accountKind: row.accountKind,
    onboarded: !!row.onboardedAt,
    form: row.form,
    preferredLanguage: row.preferredLanguage ?? "en",
  };
}

/** For pages and actions that require a learner. Redirects to sign-in (and onboarding if needed). */
export async function requireUser(opts: { allowNotOnboarded?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (!opts.allowNotOnboarded && !user.onboarded) redirect("/onboarding");
  return user;
}
