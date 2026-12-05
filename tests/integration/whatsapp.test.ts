import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, pool } from "@/server/db/client";
import * as s from "@/server/db/schema";
import type { InboundMessage, MessagingChannel, OutboundMessage } from "@/server/integrations/ports";
import { handleInbound, recordStatuses } from "@/server/channels/whatsapp/webhook";
import { createLinkCode } from "@/server/channels/linking";
import { getSessionView } from "@/server/learning/queries";
import { continueSession, submitAnswer } from "@/server/learning/engine";

beforeAll(() => {
  process.env.WHATSAPP_ID_HASH_KEY = "k".repeat(64);
});
afterAll(async () => {
  await pool.end();
});

/** A fake channel that records what NEXORA would send. */
function fakeChannel() {
  const sent: OutboundMessage[] = [];
  const channel: MessagingChannel = {
    id: "fake",
    channel: "whatsapp",
    maxTextLength: 4096,
    async send(m) {
      sent.push(m);
      return { messageKey: m.messageKey, accepted: true, providerMessageId: `out.${sent.length}` };
    },
  };
  return { channel, sent };
}

const PHONE = `2637${Math.floor(Math.random() * 1e8)}`;
const BSUID = `ZW.${randomUUID().replace(/-/g, "")}`;

function inbound(text: string, opts: Partial<InboundMessage> = {}): InboundMessage {
  return { channel: "whatsapp", providerMessageId: `wamid.${randomUUID()}`, from: PHONE, fromProviderUserId: BSUID, text, kind: "text", receivedAt: new Date(), ...opts };
}

async function say(text: string, opts: Partial<InboundMessage> = {}) {
  const { channel, sent } = fakeChannel();
  const msg = inbound(text, opts);
  await handleInbound(channel, [msg]);
  return { msg, sent, all: sent.map((m) => m.text).join("\n---\n") };
}

async function makeLearner() {
  const [u] = await db.insert(s.users).values({ username: `wa_${randomUUID().slice(0, 8)}`, displayName: "Chipo", passwordHash: "x" }).returning();
  await db.insert(s.learnerProfiles).values({ userId: u.id, ageBand: "16-17", onboardingCompletedAt: new Date() });
  return u.id;
}

async function activeSession(learner: string) {
  const [row] = await db.select().from(s.learningSessions).where(eq(s.learningSessions.learnerId, learner));
  return row;
}

async function optionLetter(questionId: string, kind: "correct" | "misconception") {
  const opts = await db.select().from(s.questionOptions).where(eq(s.questionOptions.questionId, questionId));
  return (kind === "correct" ? opts.find((o) => o.isCorrect) : opts.find((o) => o.misconceptionId))!.label;
}

describe("WhatsApp channel over the shared learning engine", () => {
  it("links with a one-time code, teaches, and shares one session and record with the web app", async () => {
    const learner = await makeLearner();

    // unknown sender → instructions to link; nothing about any account is revealed
    let r = await say("Hi");
    expect(r.all).toMatch(/link your NEXORA account/i);

    // link with a code created in the web app
    const { code } = await createLinkCode(learner);
    r = await say(`LINK ${code.toLowerCase()}`);
    expect(r.all).toMatch(/Linked! Hi Chipo/);
    const [link] = await db.select().from(s.channelLinks).where(eq(s.channelLinks.userId, learner));
    expect(link.phoneHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(link)).not.toContain(PHONE.slice(3)); // the number itself is never stored
    const consent = await db.select().from(s.consentRecords).where(and(eq(s.consentRecords.userId, learner), eq(s.consentRecords.consentType, "whatsapp")));
    expect(consent).toHaveLength(1);

    // codes are single-use
    r = await say(`LINK ${code}`, { from: "263779999999", fromProviderUserId: "ZW.other" });
    expect(r.all).toMatch(/isn’t valid or has expired/);

    // LEARN starts the diagnostic on WhatsApp
    r = await say("learn");
    expect(r.all).toMatch(/Quick check 1 of/);
    const sess = await activeSession(learner);
    expect(sess.startedChannel).toBe("whatsapp");

    // answer with the misconception distractor
    const q1 = sess.data.currentQuestionId!;
    r = await say(await optionLetter(q1, "misconception"));
    expect(r.all).toMatch(/Misconception spotted/);
    expect(r.sent.at(-1)!.quickReplies?.[0].id).toBe("next");

    // a redelivered webhook (same message id) is ignored — no second answer, no second reply
    const { channel, sent } = fakeChannel();
    await handleInbound(channel, [r.msg]);
    expect(sent).toHaveLength(0);
    const answers = await db.select().from(s.assessmentAnswers).where(eq(s.assessmentAnswers.sessionId, sess.id));
    expect(answers).toHaveLength(1);
    expect(answers[0].channel).toBe("whatsapp");

    // tapping Continue moves on
    r = await say("Continue", { kind: "reply", replyId: "next" });
    expect(r.all).toMatch(/Quick check 2 of/);

    // the web app sees exactly the same session and question
    const web = await getSessionView(learner, sess.id);
    expect(web!.view).toBe("question");
    expect(web!.channel).toEqual({ started: "whatsapp", last: "whatsapp" });

    // answer on the web, then continue on WhatsApp
    if (web!.view !== "question") throw new Error("expected question");
    const correct = (await db.select().from(s.questionOptions).where(eq(s.questionOptions.questionId, web!.question.id))).find((o) => o.isCorrect);
    if (correct) await submitAnswer(learner, sess.id, { questionId: web!.question.id, clientAnswerId: randomUUID(), optionId: correct.id });
    else {
      const [q] = await db.select().from(s.questions).where(eq(s.questions.id, web!.question.id));
      await submitAnswer(learner, sess.id, { questionId: q.id, clientAnswerId: randomUUID(), value: String(q.numericKey!.value) });
    }
    await continueSession(learner, sess.id);
    r = await say("next");
    expect(r.all).toMatch(/Quick check 3 of/);

    // numeric questions: unreadable text is not evidence
    const cur = await activeSession(learner);
    const [q3] = await db.select().from(s.questions).where(eq(s.questions.id, cur.data.currentQuestionId!));
    if (q3.type === "numeric") {
      r = await say("no idea");
      expect(r.all).not.toMatch(/Correct|Not quite/);
      r = await say(`${q3.numericKey!.value} ${q3.numericKey!.unit}`);
      expect(r.all).toMatch(/Correct/);
    }

    // a learner identified only by BSUID later (phone hidden by a username) is still recognised
    r = await say("progress", { from: undefined });
    expect(r.all).toMatch(/Mastery Passport/);

    // unlinking stops access from WhatsApp
    r = await say("UNLINK");
    expect(r.all).toMatch(/no longer linked/);
    r = await say("learn");
    expect(r.all).toMatch(/link your NEXORA account/i);
    expect(await db.select().from(s.channelLinks).where(eq(s.channelLinks.userId, learner))).toHaveLength(0);
  });

  it("expired codes are refused and a WhatsApp account cannot be linked to two learners", async () => {
    const a = await makeLearner();
    const b = await makeLearner();
    const old = await createLinkCode(a, new Date(Date.now() - 60 * 60_000));
    const sender = { from: `2637${Math.floor(Math.random() * 1e8)}`, fromProviderUserId: `ZW.${randomUUID()}` };
    let r = await say(`LINK ${old.code}`, sender);
    expect(r.all).toMatch(/expired/);

    const ca = await createLinkCode(a);
    r = await say(`LINK ${ca.code}`, sender);
    expect(r.all).toMatch(/Linked!/);
    const cb = await createLinkCode(b);
    r = await say(`LINK ${cb.code}`, sender);
    expect(r.all).toMatch(/already linked to a different/);
  });

  it("offers a menu, a language choice, topic choice and practise; records delivery receipts in order", async () => {
    const learner = await makeLearner();
    const sender = { from: `2637${Math.floor(Math.random() * 1e8)}`, fromProviderUserId: `ZW.${randomUUID().replace(/-/g, "")}` };
    const { code } = await createLinkCode(learner);
    let r = await say(`LINK ${code}`, sender);
    // linking ends with the language question as three buttons
    expect(r.sent.at(-1)!.quickReplies!.map((b) => b.id)).toEqual(["lang:en", "lang:sn", "lang:nd"]);

    r = await say("Shona", { ...sender, kind: "reply", replyId: "lang:sn" });
    expect(r.all).toMatch(/Mazvita! Language set to \*Shona\*/);
    const [p] = await db.select().from(s.learnerProfiles).where(eq(s.learnerProfiles.userId, learner));
    expect(p.preferredLanguage).toBe("sn");

    r = await say("menu", sender);
    const list = r.sent.at(-1)!.list!;
    expect(list.button).toBe("Menu");
    const rows = list.sections.flatMap((x) => x.rows);
    expect(rows.map((x) => x.id)).toEqual(expect.arrayContaining(["learn", "practise", "progress", "language"]));
    const topicRow = rows.find((x) => x.id.startsWith("topic:") && x.title === "Newton's Second Law")!;
    expect(topicRow).toBeTruthy();
    expect(list.sections.map((x) => x.title)).toEqual(expect.arrayContaining(["Physics", "Mathematics"]));

    // choosing a topic opens (or resumes) that topic's lesson in the shared engine
    r = await say(topicRow.title, { ...sender, kind: "reply", replyId: topicRow.id });
    expect(r.all).toMatch(/Newton's Second Law/);
    const sess = await activeSession(learner);
    expect(sess.lastChannel).toBe("whatsapp");
    r = await say(topicRow.title, { ...sender, kind: "reply", replyId: topicRow.id });
    expect(await db.select().from(s.learningSessions).where(eq(s.learningSessions.learnerId, learner))).toHaveLength(1);

    r = await say("practise", sender);
    expect(r.all).toMatch(/Nothing needs revising|Practise:/);

    // every reply's provider id is recorded; receipts never move a message backwards
    const id = r.sent.length ? `wamid.receipt.${randomUUID()}` : "";
    await recordStatuses([{ providerMessageId: id, status: "read", at: new Date() }]);
    await recordStatuses([{ providerMessageId: id, status: "delivered", at: new Date() }]);
    let [row] = await db.select().from(s.outboundMessages).where(eq(s.outboundMessages.providerMessageId, id));
    expect(row.status).toBe("read");
    await recordStatuses([{ providerMessageId: id, status: "failed", at: new Date(), errorCode: 131026, errorTitle: "Message undeliverable" }]);
    [row] = await db.select().from(s.outboundMessages).where(eq(s.outboundMessages.providerMessageId, id));
    expect(row).toMatchObject({ status: "failed", errorCode: 131026 });
    expect((await db.select().from(s.outboundMessages).where(eq(s.outboundMessages.providerMessageId, "out.1"))).length).toBe(1);
  });
});
