import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { getSessionView, type SessionView } from "@/server/learning/queries";
import { continueAction, hintAction } from "@/server/learning/actions";
import { Card, PageSkeleton } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { MasteryBadge, MASTERY_LABEL } from "@/components/learning/mastery-badge";
import { RichText } from "@/components/learning/rich-text";
import { AnswerForm } from "@/components/learning/answer-form";
import { ReportQuestion } from "@/components/account/account-controls";
import { REPORT_REASONS } from "@/server/account/reports";
import { ArrowRight, BulbIcon, CheckIcon, SparkIcon, XIcon } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Tutoring workspace" };

export default function LearnPage({ params }: PageProps<"/learn/[sessionId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Workspace params={params} />
    </Suspense>
  );
}

const PHASE: Record<string, { label: string; tone: string }> = {
  diagnosing: { label: "Diagnose", tone: "text-[#b9b8ff]" },
  teaching: { label: "Teach", tone: "text-cyan-glow" },
  remediating: { label: "Adapt", tone: "text-gold-400" },
  practising: { label: "Practise", tone: "text-cyan-glow" },
  verifying: { label: "Verify", tone: "text-ok" },
  completed: { label: "Complete", tone: "text-ok" },
};

const STEPS = ["diagnosing", "teaching", "practising", "verifying"] as const;

async function Workspace({ params }: { params: Promise<{ sessionId: string }> }) {
  const user = await requireUser();
  const { sessionId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(sessionId)) notFound();
  const v = await getSessionView(user.id, sessionId);
  if (!v) notFound();

  const stepIndex = STEPS.indexOf((v.state === "remediating" ? "teaching" : v.state) as (typeof STEPS)[number]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="min-w-0 space-y-5">
        <div>
          <Link href={`/subjects/${v.subject.slug}`} className="focus-ring rounded text-sm text-ink-300 hover:text-white">
            ← {v.subject.name}
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">{v.topic.title}</h1>
          {v.mode === "revision" && <p className="text-sm text-gold-400">Revision session</p>}
        </div>

        <ol className="flex gap-1.5" aria-label="Learning loop">
          {STEPS.map((st, i) => (
            <li key={st} className="flex-1">
              <div className={`h-1.5 rounded-full ${v.state === "completed" || i < stepIndex ? "bg-cyan-glow" : i === stepIndex ? "bg-gold-500" : "bg-night-600"}`} />
              <span className={`mt-1 block text-[11px] font-semibold ${i === stepIndex ? "text-white" : "text-ink-400"}`}>{PHASE[st].label}</span>
            </li>
          ))}
        </ol>

        {v.view === "question" && <QuestionView v={v} />}
        {v.view === "feedback" && <FeedbackView v={v} />}
        {v.view === "teaching" && <TeachingView v={v} />}
        {v.view === "completed" && <CompletedView v={v} />}
      </div>

      <aside className="space-y-4">
        <a href={`/notes/${v.topic.slug}`} className="focus-ring surface block p-4 hover:ring-1 hover:ring-cyan-glow/40">
          <p className="text-sm font-bold text-white">📖 Study notes</p>
          <p className="mt-1 text-xs text-ink-300">Read the whole topic, and save it to study offline.</p>
        </a>
        {v.topic.slug === "newtons-second-law" && (
          <Link href="/lab/forces" className="focus-ring surface block p-4 hover:ring-1 hover:ring-cyan-glow/40">
            <p className="text-sm font-bold text-white">🧪 Try the force lab</p>
            <p className="mt-1 text-xs text-ink-300">Push a cart, change its mass and see F = ma happen.</p>
          </Link>
        )}
        <Card>
          <h2 className="text-sm font-bold text-white">Objectives in this topic</h2>
          <ul className="mt-3 space-y-3">
            {v.progress.map((o) => (
              <li key={o.id} className={`rounded-xl p-2.5 ${v.focus?.id === o.id ? "bg-indigo-glow/15 ring-1 ring-indigo-glow/40" : ""}`}>
                <p className="text-sm text-ink-100">{o.label}</p>
                <MasteryBadge state={o.state} className="mt-1.5" />
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h2 className="text-sm font-bold text-white">Session</h2>
          <p className="mt-2 text-xs text-ink-300">
            Started on {v.channel.started === "whatsapp" ? "WhatsApp" : "the web app"} · last used on{" "}
            {v.channel.last === "whatsapp" ? "WhatsApp" : "the web app"}. Every answer is saved as it’s checked.
          </p>
          {v.topic.reviewStatus !== "reviewed" && (
            <p className="mt-2 text-xs text-ink-400">Pilot content — awaiting review by a ZIMSEC {v.subject.name} teacher.</p>
          )}
        </Card>
      </aside>
    </div>
  );
}

type V<K extends SessionView["view"]> = Extract<SessionView, { view: K }>;

function QuestionView({ v }: { v: V<"question"> }) {
  const q = v.question;
  const phaseLabel =
    v.state === "diagnosing"
      ? `Diagnostic question ${v.diagnostic.done + 1} of ${v.diagnostic.total}`
      : v.state === "verifying"
        ? "Independent check — a fresh question, no hints"
        : "Practice";
  return (
    <Card glow>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`text-xs font-bold uppercase tracking-[0.16em] ${PHASE[v.state]?.tone ?? "text-cyan-glow"}`}>{phaseLabel}</p>
        {v.focus && <p className="text-xs text-ink-400">{v.focus.label}</p>}
      </div>
      <div className="mt-3 text-lg text-white">
        <RichText body={q.stem} className="[&_p]:text-white [&_p]:text-lg" />
      </div>

      {q.hints.length > 0 && (
        <ol className="mt-4 space-y-2" aria-label="Hints">
          {q.hints.map((h, i) => (
            <li key={i} className="flex gap-3 rounded-xl border border-gold-500/30 bg-gold-500/5 p-3 text-sm">
              <BulbIcon className="h-5 w-5 shrink-0 text-gold-400" />
              <span>
                <span className="font-semibold text-gold-400">Hint {i + 1}: </span>
                <RichText body={h} className="inline [&_p]:inline" />
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-5">
        <AnswerForm key={q.id} sessionId={v.id} questionId={q.id} type={q.type} options={q.options} unit={q.unit} />
      </div>

      {v.state === "practising" && q.hints.length < q.hintsTotal && (
        <form action={hintAction} className="mt-3">
          <input type="hidden" name="sessionId" value={v.id} />
          <SubmitButton variant="ghost" size="sm" pendingText="…">
            <BulbIcon className="h-4 w-4 text-gold-400" />
            {q.hints.length === 0 ? "I need a hint" : "Another hint"}
          </SubmitButton>
          <p className="mt-1 pl-4 text-xs text-ink-400">Hints help you learn. Answers with hints count as guided, not independent.</p>
        </form>
      )}
      {v.state === "diagnosing" && (
        <p className="mt-4 text-xs text-ink-400">No hints in the diagnostic — it’s fine not to know yet. This tells NEXORA where to start.</p>
      )}
    </Card>
  );
}

function FeedbackView({ v }: { v: V<"feedback"> }) {
  const f = v.feedback;
  const good = f.isCorrect;
  return (
    <Card glow className={good ? "border-ok/40" : "border-warn/40"}>
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-full ${good ? "bg-ok/15 text-ok" : "bg-warn/15 text-warn"}`}>
          {good ? <CheckIcon className="h-6 w-6" /> : <XIcon className="h-6 w-6" />}
        </span>
        <div>
          <h2 className="text-lg font-bold text-white">
            {good ? (f.independent ? "Correct — on your own!" : "Correct, with a hint") : f.phase === "diagnostic" ? "Thanks — that helps us plan" : "Not quite yet"}
          </h2>
          <p className="text-sm text-ink-300">Saved to your learning record.</p>
        </div>
      </div>

      <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
        <div className="rounded-xl bg-night-800/70 p-3">
          <dt className="text-xs text-ink-400">Your answer</dt>
          <dd className="mt-1 text-ink-100">{f.yourAnswer}</dd>
        </div>
        {!good && (
          <div className="rounded-xl bg-night-800/70 p-3">
            <dt className="text-xs text-ink-400">Correct answer</dt>
            <dd className="mt-1 text-ink-100">
              <RichText body={f.correctAnswer} className="[&_p]:text-ink-100" />
            </dd>
          </div>
        )}
      </dl>

      {f.misconception && (
        <div className="mt-4 rounded-xl border border-gold-500/40 bg-gold-500/5 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-gold-400">
            <SparkIcon className="h-4 w-4" /> Misconception spotted: {f.misconception.label}
          </p>
          <p className="mt-1 text-sm text-ink-200">{f.misconception.description}</p>
          <p className="mt-2 text-xs text-ink-400">Detected from your answer choice using reviewed rules — NEXORA will adapt the next step.</p>
        </div>
      )}

      <div className="mt-4">
        <h3 className="text-sm font-semibold text-ink-200">How it works</h3>
        <RichText body={f.solution} className="mt-1 text-sm" />
      </div>

      {f.masteryChanged && (
        <div className="mt-4 rounded-xl bg-indigo-glow/10 p-4 text-sm">
          <p className="font-semibold text-white">
            Mastery update: {MASTERY_LABEL[f.masteryChanged.from]} → <MasteryBadge state={f.masteryChanged.to} />
          </p>
          <p className="mt-1 text-ink-300">{f.masteryChanged.reason}</p>
        </div>
      )}

      <details className="group mt-4 rounded-xl border border-indigo-glow/20 bg-night-900/60 text-sm">
        <summary className="focus-ring cursor-pointer list-none rounded-xl px-4 py-3 font-semibold text-cyan-glow">
          <span className="group-open:hidden">▸</span>
          <span className="hidden group-open:inline">▾</span> How NEXORA decided
        </summary>
        <dl className="grid gap-x-4 gap-y-2 px-4 pb-4 text-xs sm:grid-cols-[10rem_1fr]">
          <dt className="text-ink-400">Saved</dt>
          <dd className="text-ink-100">
            Answer record <span className="font-mono">{f.proof.answerId.slice(0, 8)}</span> · {f.proof.channel === "whatsapp" ? "WhatsApp" : "web app"} ·{" "}
            {new Date(f.proof.savedAt).toLocaleTimeString("en-GB", { timeZone: "Africa/Harare", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </dd>
          <dt className="text-ink-400">Question</dt>
          <dd className="text-ink-100">
            <span className="font-mono">{f.proof.questionCode}</span> v{f.proof.questionVersion} · {f.proof.phase}
          </dd>
          <dt className="text-ink-400">Marking</dt>
          <dd className="text-ink-100">
            {f.proof.rule} ({f.proof.scoring})
          </dd>
          {f.proof.misconceptionSource && (
            <>
              <dt className="text-ink-400">Misconception</dt>
              <dd className="text-ink-100">{f.proof.misconceptionSource}</dd>
            </>
          )}
          <dt className="text-ink-400">Counts as</dt>
          <dd className="text-ink-100">
            {f.proof.independent ? "Independent evidence" : `Guided evidence (${f.hintsUsed} hint${f.hintsUsed === 1 ? "" : "s"} used) — doesn't prove mastery on its own`}
          </dd>
          {f.proof.mastery && (
            <>
              <dt className="text-ink-400">Mastery rules</dt>
              <dd className="text-ink-100">
                <span className="font-mono">{f.proof.mastery.rulesVersion}</span> · score {Math.round(f.proof.mastery.score * 100)}% from{" "}
                {f.proof.mastery.evidenceCount} answer{f.proof.mastery.evidenceCount === 1 ? "" : "s"}
                {f.proof.mastery.eventId ? <> · event <span className="font-mono">{f.proof.mastery.eventId.slice(0, 8)}</span></> : null}
              </dd>
            </>
          )}
          <dt className="text-ink-400">AI used</dt>
          <dd className="text-ink-100">{f.proof.ai}</dd>
        </dl>
      </details>

      <ReportQuestion answerId={f.proof.answerId} reasons={REPORT_REASONS} />

      <form action={continueAction} className="mt-6">
        <input type="hidden" name="sessionId" value={v.id} />
        <SubmitButton size="lg" pendingText="Loading…" className="w-full sm:w-auto" autoFocus>
          Continue <ArrowRight className="h-5 w-5" />
        </SubmitButton>
      </form>
    </Card>
  );
}

const STRATEGY: Record<string, string> = {
  full_lesson: "Lesson",
  fast_track: "Fast track",
  remediation: "Adapted for you",
  alt_explanation: "A different explanation",
  revision: "Revision",
};

function TeachingView({ v }: { v: V<"teaching"> }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-cyan-glow/30 bg-cyan-glow/5 p-4">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-glow">
          {STRATEGY[v.teaching.strategy] ?? "Lesson"} · why this step
        </p>
        <p className="mt-1 text-sm text-ink-100">{v.teaching.reason}</p>
      </div>
      {v.teaching.chunks.map((c) => (
        <Card key={c.id}>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
            {c.kind === "local_example" ? "🇿🇼 Local example" : c.kind === "worked_example" ? "Worked example" : c.kind === "remediation" ? "Clearing up a misconception" : c.kind === "summary" ? "Recap" : "Explanation"}
          </p>
          <h2 className="mt-1 text-lg font-bold text-white">{c.title}</h2>
          <RichText body={c.body} className="mt-3" />
        </Card>
      ))}
      <form action={continueAction}>
        <input type="hidden" name="sessionId" value={v.id} />
        <SubmitButton size="lg" pendingText="Loading…" className="w-full sm:w-auto">
          I’m ready to practise <ArrowRight className="h-5 w-5" />
        </SubmitButton>
      </form>
    </div>
  );
}

function CompletedView({ v }: { v: V<"completed"> }) {
  return (
    <Card glow className="text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-ok/15 text-ok">
        <CheckIcon className="h-9 w-9" />
      </div>
      <h2 className="mt-4 text-2xl font-extrabold text-white">{v.mode === "revision" ? "Revision complete" : "Topic complete"}</h2>
      <p className="mx-auto mt-2 max-w-md text-ink-300">
        Every objective you worked on is saved with the evidence behind it. Spaced reviews will appear in your revision centre.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/progress">See my Mastery Passport</ButtonLink>
        <ButtonLink href="/dashboard" variant="secondary">
          Back to dashboard
        </ButtonLink>
      </div>
    </Card>
  );
}
