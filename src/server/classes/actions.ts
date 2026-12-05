"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/server/db/client";
import { classes, classMembers } from "@/server/db/schema";
import { createSession, requireUser } from "@/server/auth/session";
import { rateLimit } from "@/server/platform/rate-limit";
import { audit } from "@/server/platform/audit";
import { createDemoAccount } from "./demo";
import { ensureSampleClass } from "./sample";

export async function startDemoAction(formData: FormData) {
  const kind = formData.get("kind") === "teacher" ? "teacher" : "learner";
  const ip = ((await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local").trim();
  if (!(await rateLimit(`demo:${ip}`, 30, 3600))) redirect("/?demo=busy");
  const userId = await createDemoAccount(kind);
  await createSession(userId);
  // first demo after a deploy builds the sample class in the background (no-op once built)
  after(() => ensureSampleClass().catch((e) => console.error("[sample-class]", e)));
  redirect(kind === "teacher" ? "/teach" : "/dashboard");
}

export type JoinState = { error?: string; joined?: string } | undefined;

export async function joinClassAction(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const user = await requireUser();
  const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,10}$/).safeParse(formData.get("code"));
  if (!code.success) return { error: "Enter the class code your teacher gave you." };
  if (!(await rateLimit(`class:join:${user.id}`, 10, 3600))) return { error: "Too many attempts. Try again in an hour." };
  const [cls] = await db.select({ id: classes.id, name: classes.name }).from(classes).where(eq(classes.joinCode, code.data));
  if (!cls) return { error: "No class has that code. Check it with your teacher." };
  await db.insert(classMembers).values({ classId: cls.id, learnerId: user.id }).onConflictDoNothing();
  await audit("class.joined", { actorUserId: user.id, entity: "class", entityId: cls.id });
  refresh();
  return { joined: cls.name };
}

export async function leaveClassAction(formData: FormData) {
  const user = await requireUser();
  const classId = z.uuid().safeParse(formData.get("classId"));
  if (!classId.success) return;
  await db.delete(classMembers).where(and(eq(classMembers.classId, classId.data), eq(classMembers.learnerId, user.id)));
  await audit("class.left", { actorUserId: user.id, entity: "class", entityId: classId.data });
  refresh();
}
