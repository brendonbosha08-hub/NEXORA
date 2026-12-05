"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { rateLimit } from "@/server/platform/rate-limit";
import { continueSession, EngineError, revealHint, startSession, submitAnswer } from "./engine";

const uuid = z.string().uuid();

export async function startTopicAction(formData: FormData) {
  const user = await requireUser();
  const topicId = uuid.parse(formData.get("topicId"));
  const id = await startSession(user.id, topicId, { mode: "topic" });
  redirect(`/learn/${id}`);
}

export async function startRevisionAction(formData: FormData) {
  const user = await requireUser();
  const topicId = uuid.parse(formData.get("topicId"));
  const objectiveId = uuid.parse(formData.get("objectiveId"));
  const id = await startSession(user.id, topicId, { mode: "revision", objectiveId });
  redirect(`/learn/${id}`);
}

export type AnswerState = { message?: string } | undefined;

const answerSchema = z.object({
  sessionId: uuid,
  questionId: uuid,
  clientAnswerId: z.string().min(8).max(64),
  optionId: uuid.optional(),
  value: z.string().max(100).optional(),
});

export async function submitAnswerAction(_prev: AnswerState, formData: FormData): Promise<AnswerState> {
  const user = await requireUser();
  const parsed = answerSchema.safeParse({
    sessionId: formData.get("sessionId"),
    questionId: formData.get("questionId"),
    clientAnswerId: formData.get("clientAnswerId"),
    optionId: formData.get("optionId") || undefined,
    value: formData.get("value") ?? undefined,
  });
  if (!parsed.success) return { message: "Choose or type an answer first." };
  if (!(await rateLimit(`answer:${user.id}`, 60, 60))) return { message: "Slow down a little — try again in a minute." };
  try {
    const res = await submitAnswer(user.id, parsed.data.sessionId, parsed.data);
    if (res.status === "unreadable") return { message: res.message };
  } catch (e) {
    if (e instanceof EngineError && e.code === "conflict") {
      refresh();
      return { message: e.message };
    }
    throw e;
  }
  refresh();
  return undefined;
}

export async function hintAction(formData: FormData) {
  const user = await requireUser();
  await revealHint(user.id, uuid.parse(formData.get("sessionId")));
  refresh();
}

export async function continueAction(formData: FormData) {
  const user = await requireUser();
  await continueSession(user.id, uuid.parse(formData.get("sessionId")));
  refresh();
}
