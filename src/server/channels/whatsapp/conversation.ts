import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { learnerProfiles, subjects, topics, users } from "@/server/db/schema";
import { continueSession, EngineError, revealHint, startSession, submitAnswer } from "@/server/learning/engine";
import { getDashboard, getRevisionItems, getSessionView } from "@/server/learning/queries";
import { audit } from "@/server/platform/audit";
import { getStreak } from "@/server/learning/streaks";
import { DAILY_GOAL } from "@/lib/streak";
import type { InboundMessage } from "@/server/integrations/ports";
import { rateLimit } from "@/server/platform/rate-limit";
import { findLinkedUser, normaliseLinkCode, redeemLinkCode, unlinkWhatsApp, type SenderIds } from "../linking";
import { BUTTONS, MASTERY_TEXT, matchOption, renderView, type Reply } from "./render";

/**
 * WhatsApp conversation handler. It is a thin channel over the SAME learning engine, sessions and
 * mastery records as the web app — there is no separate WhatsApp tutor. Returns the replies to send.
 */

export function appUrl() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  return host ? `https://${host}` : (process.env.APP_URL ?? "https://nexora-three-delta-37.vercel.app");
}

const HELP = (name?: string) =>
  [
    `👋 ${name ? `Hi ${name}! ` : ""}This is *NEXORA* — we don’t just give you answers, we help you understand.`,
    "",
    "Your lessons here are the same as in the web app: same progress, same Mastery Passport.",
    "",
    "*MENU* — choose a subject or topic",
    "*LEARN* — start or continue your lesson",
    "*PRACTISE* — revise what needs work",
    "*HINT* — get a hint for the current question",
    "*PROGRESS* — see your mastery",
    "*LANGUAGE* — English, Shona or Ndebele",
    "*UNLINK* — disconnect this WhatsApp from your account",
  ].join("\n");

const NOT_LINKED = () =>
  [
    "👋 Welcome to *NEXORA*, the ZIMSEC O-Level learning companion.",
    "",
    "To learn here, link your NEXORA account first:",
    `1. Sign in at ${appUrl()}`,
    "2. Open *Settings → WhatsApp* and tap *Get a link code*",
    "3. Send it here as: *LINK ABC123*",
    "",
    "We never link an account by phone number alone.",
  ].join("\n");

type Command = "link" | "help" | "menu" | "learn" | "next" | "hint" | "progress" | "practise" | "language" | "topic" | "unlink" | null;

const LANGS = { en: "English", sn: "Shona", nd: "Ndebele" } as const;
type Lang = keyof typeof LANGS;

export function parseCommand(msg: Pick<InboundMessage, "text" | "replyId">): { cmd: Command; arg?: string } {
  if (msg.replyId) {
    if (["next", "hint", "progress", "learn", "help", "menu", "practise", "language"].includes(msg.replyId)) return { cmd: msg.replyId as Command };
    const lang = /^lang:(en|sn|nd)$/.exec(msg.replyId);
    if (lang) return { cmd: "language", arg: lang[1] };
    const topic = /^topic:([0-9a-f-]{36})$/.exec(msg.replyId);
    if (topic) return { cmd: "topic", arg: topic[1] };
  }
  const t = msg.text.trim();
  const link = /^link\s+([a-z0-9][a-z0-9\s-]{4,12})$/i.exec(t);
  if (link) return { cmd: "link", arg: link[1] };
  const w = t.toLowerCase().replace(/[!.?]+$/, "");
  if (["hi", "hello", "hey", "help", "start", "mhoro", "salibonani"].includes(w)) return { cmd: "help" };
  if (["menu", "subjects", "topics"].includes(w)) return { cmd: "menu" };
  if (["practise", "practice", "revise", "revision"].includes(w)) return { cmd: "practise" };
  if (["language", "lang", "mutauro", "ulimi"].includes(w)) return { cmd: "language" };
  if (["english", "shona", "ndebele"].includes(w)) return { cmd: "language", arg: { english: "en", shona: "sn", ndebele: "nd" }[w] };
  if (["learn", "lesson", "resume", "continue learning"].includes(w)) return { cmd: "learn" };
  if (["next", "continue", "ready", "i'm ready", "im ready", "ok", "okay"].includes(w)) return { cmd: "next" };
  if (w === "hint") return { cmd: "hint" };
  if (["progress", "passport", "mastery"].includes(w)) return { cmd: "progress" };
  if (["unlink", "stop"].includes(w)) return { cmd: "unlink" };
  return { cmd: null };
}

async function currentSessionId(learnerId: string) {
  const d = await getDashboard(learnerId);
  return { sessionId: d.activeSession?.id ?? null, dash: d };
}

async function showCurrent(learnerId: string, sessionId: string): Promise<Reply[]> {
  const v = await getSessionView(learnerId, sessionId);
  return v ? renderView(v) : [{ text: "I couldn’t find that lesson. Send *LEARN* to start again." }];
}

async function learn(learnerId: string): Promise<Reply[]> {
  const { sessionId, dash } = await currentSessionId(learnerId);
  if (sessionId) return [{ text: "Picking up where you left off 👇" }, ...(await showCurrent(learnerId, sessionId))];
  if (!dash.recommended)
    return [{ text: "🎉 You’ve verified every objective that’s available right now. More topics are being prepared.", quickReplies: [BUTTONS.progress] }];
  const sid = await startSession(learnerId, dash.recommended.topicId, { channel: "whatsapp" });
  return [{ text: `Starting *${dash.recommended.title}* 🚀` }, ...(await showCurrent(learnerId, sid))];
}

/** The main menu: a WhatsApp list of what to do and every available topic, grouped by subject. */
async function menu(learnerId: string, intro?: string): Promise<Reply[]> {
  const [d, rev] = await Promise.all([getDashboard(learnerId), getRevisionItems(learnerId)]);
  const available = await db
    .select({ id: topics.id, title: topics.title, subject: subjects.name })
    .from(topics)
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .where(eq(topics.status, "available"))
    .orderBy(asc(subjects.sortOrder), asc(topics.sortOrder));
  const pct = new Map(d.topics.map((t) => [t.id, t.percent]));
  const doRows = [
    d.activeSession
      ? { id: "learn", title: "Continue lesson", description: d.activeSession.topicTitle }
      : { id: "learn", title: "Start learning", description: d.recommended ? `Next: ${d.recommended.title}` : "Pick up the next topic" },
    { id: "practise", title: "Practise", description: rev.length ? `${rev.length} objective${rev.length === 1 ? "" : "s"} to revise` : "Nothing due right now" },
    { id: "progress", title: "My progress", description: `${d.stats.verified} of ${d.stats.objectives} objectives verified` },
    { id: "language", title: "Language" },
  ];
  const bySubject = new Map<string, typeof available>();
  for (const t of available) bySubject.set(t.subject, [...(bySubject.get(t.subject) ?? []), t]);
  return [
    {
      text: `${intro ? `${intro}\n\n` : ""}What would you like to do? Tap *Menu* to choose.`,
      list: {
        button: "Menu",
        sections: [
          { title: "Do", rows: doRows },
          ...[...bySubject].map(([subject, ts]) => ({
            title: subject,
            rows: ts.map((t) => ({ id: `topic:${t.id}`, title: t.title, description: `${pct.get(t.id) ?? 0}% mastered` })),
          })),
        ],
      },
    },
  ];
}

async function openTopic(learnerId: string, topicId: string): Promise<Reply[]> {
  try {
    const sid = await startSession(learnerId, topicId, { channel: "whatsapp" });
    const [t] = await db.select({ title: topics.title }).from(topics).where(eq(topics.id, topicId));
    return [{ text: `📘 *${t?.title ?? "Topic"}*` }, ...(await showCurrent(learnerId, sid))];
  } catch (e) {
    if (e instanceof EngineError) return [{ text: "That topic isn’t available yet. Send *MENU* to choose another." }];
    throw e;
  }
}

async function practise(learnerId: string): Promise<Reply[]> {
  const items = await getRevisionItems(learnerId);
  const first = items.find((i) => i.kind === "review_due") ?? items[0];
  if (!first) return [{ text: "🎯 Nothing needs revising right now. Keep learning to unlock more!", quickReplies: [BUTTONS.learn, BUTTONS.progress] }];
  const sid = await startSession(learnerId, first.topicId, { mode: "revision", objectiveId: first.objectiveId, channel: "whatsapp" });
  return [{ text: `🔁 *Practise: ${first.label}* (${first.topicTitle})\n${first.why}` }, ...(await showCurrent(learnerId, sid))];
}

async function language(learnerId: string, choice?: string): Promise<Reply[]> {
  if (!choice || !(choice in LANGS))
    return [
      {
        text: "Which language do you prefer? / Ndeupi mutauro waunoda? / Yiluphi ulimi olufunayo?",
        quickReplies: (Object.keys(LANGS) as Lang[]).map((l) => ({ id: `lang:${l}`, title: LANGS[l] })),
      },
    ];
  const lang = choice as Lang;
  await db.update(learnerProfiles).set({ preferredLanguage: lang, updatedAt: new Date() }).where(eq(learnerProfiles.userId, learnerId));
  await audit("profile.language_changed", { actorUserId: learnerId, metadata: { channel: "whatsapp", lang } });
  const thanks = { en: "Thanks!", sn: "Mazvita!", nd: "Siyabonga!" }[lang];
  const note =
    lang === "en"
      ? "Your lessons are in English."
      : `Lessons are in English for now. ${LANGS[lang]} explanations will be added topic by topic once teachers have reviewed them — your choice is saved, so you’ll get them as soon as they’re ready.`;
  return [{ text: `✅ ${thanks} Language set to *${LANGS[lang]}* (also in the web app).\n\n${note}`, quickReplies: [BUTTONS.learn, BUTTONS.menu] }];
}

async function progress(learnerId: string): Promise<Reply[]> {
  const [d, streak] = await Promise.all([getDashboard(learnerId), getStreak(learnerId)]);
  const lines = [`📊 *Your Mastery Passport* — ${d.stats.verified} of ${d.stats.objectives} objectives verified`];
  lines.push(
    streak.current
      ? `🔥 ${streak.current}-day streak · ${Math.min(streak.answersToday, DAILY_GOAL)}/${DAILY_GOAL} questions today`
      : `✨ Answer ${DAILY_GOAL} questions today to start a streak`,
  );
  for (const t of d.topics) {
    lines.push("", `*${t.title}* (${t.percent}%)`);
    for (const o of t.objs) lines.push(`• ${o.label}: ${MASTERY_TEXT[o.state]}`);
  }
  if (d.stats.answers) lines.push("", `Answers checked: ${d.stats.answers} · accuracy ${d.stats.accuracy}%`);
  lines.push("", `Full details and the reasons behind each change: ${appUrl()}/progress`);
  return [{ text: lines.join("\n"), quickReplies: [BUTTONS.learn] }];
}

async function next(learnerId: string): Promise<Reply[]> {
  const { sessionId } = await currentSessionId(learnerId);
  if (!sessionId) return learn(learnerId);
  const v = await getSessionView(learnerId, sessionId);
  if (v && (v.view === "feedback" || v.view === "teaching")) await continueSession(learnerId, sessionId, "whatsapp");
  return showCurrent(learnerId, sessionId);
}

async function hint(learnerId: string): Promise<Reply[]> {
  const { sessionId } = await currentSessionId(learnerId);
  if (!sessionId) return [{ text: "There’s no question open right now. Send *LEARN* to continue.", quickReplies: [BUTTONS.learn] }];
  const v = await getSessionView(learnerId, sessionId);
  if (v?.view !== "question") return showCurrent(learnerId, sessionId);
  if (v.state === "verifying") return [{ text: "This is an independent check, so hints are switched off. You’ve got this! 💪" }];
  await revealHint(learnerId, sessionId, "whatsapp");
  return showCurrent(learnerId, sessionId);
}

async function answer(learnerId: string, msg: InboundMessage): Promise<Reply[]> {
  const { sessionId } = await currentSessionId(learnerId);
  if (!sessionId) return [{ text: "Send *LEARN* to start a lesson, or *HELP* to see what I can do.", quickReplies: [BUTTONS.learn, BUTTONS.help] }];
  const v = await getSessionView(learnerId, sessionId);
  if (!v) return learn(learnerId);
  if (v.view !== "question") {
    const prompt = v.view === "completed" ? "This session is complete." : "Tap *Continue* (or send *NEXT*) when you’re ready for the next step.";
    return [{ text: prompt, quickReplies: v.view === "completed" ? [BUTTONS.learn, BUTTONS.progress] : [BUTTONS.next] }];
  }
  const q = v.question;
  let input: { optionId?: string; value?: string };
  if (q.type === "mcq") {
    const optionId = matchOption(msg.text, q.options);
    if (!optionId) return [{ text: `Please reply with just the letter of your answer: ${q.options.map((o) => o.label).join(", ")}.` }];
    input = { optionId };
  } else input = { value: msg.text.trim().slice(0, 60) };

  try {
    // the WhatsApp message id makes the answer idempotent: a redelivered webhook never double-counts
    const res = await submitAnswer(learnerId, sessionId, { questionId: q.id, clientAnswerId: `wa:${msg.providerMessageId}`, channel: "whatsapp", ...input });
    if (res.status === "unreadable") return [{ text: res.message }];
  } catch (e) {
    if (e instanceof EngineError) return [{ text: "That question has moved on — here’s where you are now 👇" }, ...(await showCurrent(learnerId, sessionId))];
    throw e;
  }
  return showCurrent(learnerId, sessionId);
}

export async function handleWhatsAppMessage(msg: InboundMessage): Promise<Reply[]> {
  const sender: SenderIds = { phone: msg.from, bsuid: msg.fromProviderUserId };
  const senderKey = msg.fromProviderUserId ?? msg.from ?? "unknown";
  if (!(await rateLimit(`wa:msg:${senderKey}`, 60, 600))) return [];
  const { cmd, arg } = parseCommand(msg);

  if (cmd === "link") {
    if (!(await rateLimit(`wa:link:${senderKey}`, 8, 3600))) return [{ text: "Too many link attempts. Please wait an hour and try again." }];
    const r = await redeemLinkCode(normaliseLinkCode(arg!), sender);
    if (!r.ok)
      return [
        {
          text:
            r.reason === "already_linked_elsewhere"
              ? "This WhatsApp is already linked to a different NEXORA account. Send *UNLINK* from that account first."
              : "That code isn’t valid or has expired. Get a new one in *Settings → WhatsApp* and send *LINK* followed by the code.",
        },
      ];
    const [u] = await db.select({ name: users.displayName }).from(users).where(eq(users.id, r.userId));
    return [
      { text: `✅ Linked! Hi ${u?.name ?? "there"} — your NEXORA lessons and progress now continue here.\n\n${HELP()}` },
      ...(await language(r.userId)),
    ];
  }

  const learnerId = await findLinkedUser(sender);
  if (!learnerId) return [{ text: NOT_LINKED() }];

  const [u] = await db
    .select({ name: users.displayName, deletedAt: users.deletedAt, onboarded: learnerProfiles.onboardingCompletedAt })
    .from(users)
    .innerJoin(learnerProfiles, and(eq(learnerProfiles.userId, users.id)))
    .where(eq(users.id, learnerId));
  if (!u || u.deletedAt) return [{ text: NOT_LINKED() }];
  if (!u.onboarded) return [{ text: `Please finish setting up your profile at ${appUrl()} first, then come back here.` }];

  if (msg.kind === "unsupported") return [{ text: "I can only read text messages for now. Type your answer, or send *HELP*." }];

  switch (cmd) {
    case "help":
      return [{ text: HELP(u.name) }, ...(await menu(learnerId))];
    case "menu":
      return menu(learnerId);
    case "practise":
      return practise(learnerId);
    case "language":
      return language(learnerId, arg);
    case "topic":
      return openTopic(learnerId, arg!);
    case "learn":
      return learn(learnerId);
    case "next":
      return next(learnerId);
    case "hint":
      return hint(learnerId);
    case "progress":
      return progress(learnerId);
    case "unlink":
      await unlinkWhatsApp(learnerId, "whatsapp");
      return [{ text: "This WhatsApp is no longer linked to your NEXORA account. Your progress is safe in the web app." }];
    default:
      return answer(learnerId, msg);
  }
}
