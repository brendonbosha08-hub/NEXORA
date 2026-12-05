import type { SessionView } from "@/server/learning/queries";
import type { MasteryState } from "@/server/learning/mastery";
import type { ChoiceList, QuickReply } from "@/server/integrations/ports";

/**
 * Turns the shared learning engine's session view into WhatsApp-friendly text.
 * Same content, same state as the web app — only the presentation differs.
 */

export type Reply = { text: string; quickReplies?: QuickReply[]; list?: ChoiceList };

export const BUTTONS = {
  next: { id: "next", title: "Continue" },
  ready: { id: "next", title: "I'm ready" },
  hint: { id: "hint", title: "Hint" },
  progress: { id: "progress", title: "My progress" },
  learn: { id: "learn", title: "Start learning" },
  help: { id: "help", title: "Help" },
  menu: { id: "menu", title: "Menu" },
} satisfies Record<string, QuickReply>;

export const MASTERY_TEXT: Record<MasteryState, string> = {
  not_started: "Not started",
  diagnosing: "Diagnosing",
  learning: "Learning",
  practising: "Practising",
  provisional: "Provisional mastery",
  verified: "Verified mastery ✅",
  revision_due: "Revision due",
};

/** Content markup (**bold**, $maths$, \\$ currency, "- " lists) → WhatsApp formatting (*bold*, plain maths, • lists). */
export function toWhatsAppText(body: string): string {
  const maths = (m: string) => {
    let s = m;
    for (let i = 0; i < 4; i++)
      s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, a: string, b: string) => `${/[\s+\-]/.test(a.trim()) ? `(${a.trim()})` : a.trim()} ÷ ${/[\s+\-]/.test(b.trim()) ? `(${b.trim()})` : b.trim()}`);
    return s
      .replace(/\\text\{([^}]*)\}/g, "$1")
      .replace(/\\,/g, " ")
      .replace(/\\times/g, "×")
      .replace(/\\div/g, "÷")
      .replace(/\\cdot/g, "·")
      .replace(/\\/g, "");
  };
  return body
    .trim()
    .replace(/\\\$/g, "\u0001") // \$ is a literal dollar (currency), not maths
    .replace(/\$([^$]+)\$/g, (_, m: string) => maths(m))
    .replace(/\*\*([^*]+)\*\*/g, "*$1*")
    .replace(/^\s*- /gm, "• ")
    .replace(/\u0001/g, "$");
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function renderView(v: SessionView): Reply[] {
  const topic = `${v.subject.name} · ${v.topic.title}`;
  switch (v.view) {
    case "question": {
      const q = v.question;
      const header =
        v.state === "diagnosing"
          ? `🔎 *Quick check ${Math.min(v.diagnostic.done + 1, v.diagnostic.total)} of ${v.diagnostic.total}* — so I can see what you already know`
          : v.state === "verifying"
            ? "🎯 *Independent check* — answer without hints to verify your mastery"
            : `✏️ *Practice*${v.focus ? ` — ${v.focus.label}` : ""}`;
      const options = q.type === "mcq" ? "\n\n" + q.options.map((o, i) => `*${o.label ?? LETTERS[i]}.* ${toWhatsAppText(o.body)}`).join("\n") : "";
      const hints = q.hints.length ? "\n\n" + q.hints.map((h, i) => `💡 Hint ${i + 1}: ${toWhatsAppText(h)}`).join("\n") : "";
      const how =
        q.type === "mcq"
          ? `Reply with the letter of your answer (${q.options.map((o, i) => o.label ?? LETTERS[i]).join(", ")}).`
          : `Reply with your answer as a number${q.unit ? `, e.g. _12 ${q.unit}_` : ""}.`;
      const canHint = v.state !== "verifying" && q.hints.length < q.hintsTotal;
      return [
        {
          text: `${header}\n\n${toWhatsAppText(q.stem)}${options}${hints}\n\n${how}`,
          quickReplies: canHint ? [BUTTONS.hint] : undefined,
        },
      ];
    }
    case "feedback": {
      const f = v.feedback;
      const lines = [
        f.isCorrect ? (f.independent ? "✅ *Correct!*" : "✅ *Correct, with a hint.* It counts as guided practice, not independent evidence.") : "❌ *Not quite.*",
        `Your answer: ${f.yourAnswer}`,
        ...(f.isCorrect ? [] : [`Correct answer: ${toWhatsAppText(f.correctAnswer)}`]),
      ];
      if (f.misconception) lines.push("", `🧠 *Misconception spotted: ${f.misconception.label}*`, toWhatsAppText(f.misconception.description));
      if (f.solution) lines.push("", "*Worked solution*", toWhatsAppText(f.solution));
      if (f.masteryChanged)
        lines.push("", `📈 *${MASTERY_TEXT[f.masteryChanged.to as MasteryState] ?? f.masteryChanged.to}* — ${f.masteryChanged.reason}`);
      return [{ text: lines.join("\n"), quickReplies: [BUTTONS.next] }];
    }
    case "teaching": {
      const t = v.teaching;
      const title = t.strategy === "remediation" || t.strategy === "alt_explanation" ? "🔁 *Adapted for you*" : t.strategy === "fast_track" ? "⚡ *Fast track*" : "📘 *Lesson*";
      const intro = `${title}${v.focus ? ` — ${v.focus.label}` : ""}\n_Why this step:_ ${t.reason}`;
      const chunks = t.chunks.map((c) => `*${c.title}*\n${toWhatsAppText(c.body)}`);
      return [{ text: [intro, ...chunks].join("\n\n") + "\n\nWhen you’ve read this, tap *I'm ready* to practise.", quickReplies: [BUTTONS.ready] }];
    }
    case "completed":
      return [{ text: `🎉 You’ve finished this session on *${topic}*. Your evidence is saved in your Mastery Passport.`, quickReplies: [BUTTONS.progress, BUTTONS.learn] }];
  }
}

/** Maps a typed MCQ reply ("b", "B.", "b)") to the option id. */
export function matchOption(text: string, options: { id: string; label: string | null; body: string }[]): string | null {
  const t = text.trim().replace(/[.)\]]$/, "").trim().toUpperCase();
  const byLabel = options.find((o, i) => (o.label ?? LETTERS[i]).toUpperCase() === t);
  if (byLabel) return byLabel.id;
  const byBody = options.find((o) => o.body.trim().toLowerCase() === text.trim().toLowerCase());
  return byBody?.id ?? null;
}
