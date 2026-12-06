import { InstallPrompt } from "@/components/layout/install-prompt";
import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { getDashboard, getRevisionItems } from "@/server/learning/queries";
import { getStreak } from "@/server/learning/streaks";
import { DAILY_GOAL } from "@/lib/streak";
import { startTopicAction } from "@/server/learning/actions";
import { Card, PageSkeleton } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { MasteryBadge, MASTERY_LABEL } from "@/components/learning/mastery-badge";
import { ArrowRight, RepeatIcon, SparkIcon, WhatsAppIcon } from "@/components/ui/icons";
import { timeAgo } from "@/lib/time";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

function greeting() {
  const h = new Date().getUTCHours() + 2; // Zimbabwe is UTC+2
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

async function Dashboard() {
  const user = await requireUser();
  const [d, streak, revision] = await Promise.all([getDashboard(user.id), getStreak(user.id), getRevisionItems(user.id)]);
  const overall = d.topics.length ? Math.round(d.topics.reduce((s, t) => s + t.percent, 0) / d.topics.length) : 0;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-ink-300">{greeting()},</p>
        <h1 className="text-3xl font-extrabold text-white">{user.displayName} 👋</h1>
        <p className="mt-1 text-ink-300">Keep going — understanding grows one step at a time.</p>
      </div>

      <InstallPrompt />

      <TodayCard
        streak={streak}
        focus={
          revision[0]
            ? { text: `Revise “${revision[0].label}” (${revision[0].topicTitle}) first — ${revision[0].why}`, href: "/revision", cta: "Revise now" }
            : d.activeSession
              ? { text: `Carry on with ${d.activeSession.topicTitle}.`, href: `/learn/${d.activeSession.id}`, cta: "Resume" }
              : d.recommended
                ? { text: `Start ${d.recommended.title} with a short diagnostic.`, href: "/subjects", cta: "Choose a topic" }
                : { text: "Everything available is verified. Play with the force lab to keep it fresh.", href: "/lab/forces", cta: "Open the lab" }
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card glow className="lg:col-span-2">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
            {d.activeSession ? "Continue learning" : "Recommended next"}
          </p>
          {d.activeSession ? (
            <>
              <h2 className="mt-2 text-xl font-bold text-white">{d.activeSession.topicTitle}</h2>
              <p className="mt-1 text-sm text-ink-300">
                Last active {timeAgo(d.activeSession.lastActivityAt)} on {d.activeSession.lastChannel === "whatsapp" ? "WhatsApp" : "the web app"}.
                Your place is saved.
              </p>
              <ButtonLink href={`/learn/${d.activeSession.id}`} className="mt-5">
                Resume session <ArrowRight className="h-5 w-5" />
              </ButtonLink>
            </>
          ) : d.recommended ? (
            <>
              <h2 className="mt-2 text-xl font-bold text-white">{d.recommended.title}</h2>
              <p className="mt-1 text-sm text-ink-300">
                Start with a short diagnostic. NEXORA will find what you already know and teach the gaps.
              </p>
              <form action={startTopicAction} className="mt-5">
                <input type="hidden" name="topicId" value={d.recommended.topicId} />
                <SubmitButton pendingText="Starting…">
                  Start learning <ArrowRight className="h-5 w-5" />
                </SubmitButton>
              </form>
            </>
          ) : (
            <>
              <h2 className="mt-2 text-xl font-bold text-white">Everything available is verified 🎉</h2>
              <p className="mt-1 text-sm text-ink-300">Check the revision centre to keep it secure.</p>
            </>
          )}
        </Card>

        <Card className="flex items-center gap-5">
          <ProgressRing value={overall} label="overall progress" />
          <div>
            <p className="text-sm font-semibold text-white">Mastery summary</p>
            <p className="mt-1 text-sm text-ink-300">
              <span className="font-bold text-ok">{d.stats.verified}</span> of {d.stats.objectives} objectives verified
            </p>
            <p className="text-sm text-ink-300">
              {d.stats.answers} answers{d.stats.accuracy !== null ? ` · ${d.stats.accuracy}% correct` : ""}
            </p>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-white">Topic progress</h2>
            <Link href="/progress" className="focus-ring rounded text-sm text-cyan-glow hover:underline">
              Mastery Passport →
            </Link>
          </div>
          <ul className="space-y-5">
            {d.topics.map((t) => (
              <li key={t.id}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="font-semibold text-ink-100">{t.title}</span>
                  <span className="text-sm text-ink-300">{t.percent}%</span>
                </div>
                <ProgressBar value={t.percent} label={`${t.title} progress`} />
                <ul className="mt-3 flex flex-wrap gap-2">
                  {t.objs.map((o) => (
                    <li key={o.id} className="flex items-center gap-2 rounded-full bg-night-800/80 py-1 pr-1 pl-3 text-xs text-ink-200">
                      {o.label} <MasteryBadge state={o.state} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-4">
          <Card>
            <div className="flex items-center gap-2">
              <RepeatIcon className="h-5 w-5 text-cyan-glow" />
              <h2 className="font-bold text-white">Revision due</h2>
            </div>
            <p className="mt-2 text-sm text-ink-300">
              {d.revisionCount === 0
                ? "Nothing due right now. Weak topics and spaced reviews will appear here."
                : `${d.revisionCount} objective${d.revisionCount === 1 ? "" : "s"} need${d.revisionCount === 1 ? "s" : ""} attention.`}
            </p>
            {d.revisionCount > 0 && (
              <ButtonLink href="/revision" variant="secondary" size="sm" className="mt-4">
                Open revision centre
              </ButtonLink>
            )}
          </Card>
          <Card>
            <h2 className="font-bold text-white">🧪 Force lab</h2>
            <p className="mt-2 text-sm text-ink-300">Push a cart, change the mass, add friction — and watch Newton&apos;s Second Law happen.</p>
            <ButtonLink href="/lab/forces" variant="secondary" size="sm" className="mt-3">
              Open the lab
            </ButtonLink>
          </Card>
          <Card>
            <div className="flex items-center gap-2">
              <WhatsAppIcon className="h-5 w-5 text-ok" />
              <h2 className="font-bold text-white">NEXORA on WhatsApp</h2>
            </div>
            <p className="mt-2 text-sm text-ink-300">
              Continue the same lessons on WhatsApp — same progress, same Mastery Passport.
            </p>
            <ButtonLink href="/settings" variant="secondary" size="sm" className="mt-3">
              WhatsApp linking
            </ButtonLink>
          </Card>
        </div>
      </div>

      <Card>
        <div className="mb-3 flex items-center gap-2">
          <SparkIcon className="h-5 w-5 text-gold-400" />
          <h2 className="font-bold text-white">Recent activity</h2>
        </div>
        {d.events.length === 0 ? (
          <p className="text-sm text-ink-300">No activity yet. Your mastery changes will appear here, with the reason for each one.</p>
        ) : (
          <ul className="divide-y divide-indigo-glow/10">
            {d.events.map((e) => (
              <li key={e.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm text-ink-200">
                  <span className="font-semibold text-white">{e.label}</span>: {MASTERY_LABEL[e.fromState]} → <MasteryBadge state={e.toState} />
                </span>
                <span className="text-xs text-ink-400">{timeAgo(e.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

const DAY_LETTER = ["S", "M", "T", "W", "T", "F", "S"];

function TodayCard({
  streak,
  focus,
}: {
  streak: Awaited<ReturnType<typeof getStreak>>;
  focus: { text: string; href: string; cta: string };
}) {
  const done = Math.min(streak.answersToday, DAILY_GOAL);
  const goalMet = streak.answersToday >= DAILY_GOAL;
  return (
    <Card className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center">
      <div className="flex items-center gap-4">
        <div className={`flex h-16 w-16 flex-col items-center justify-center rounded-2xl ${streak.current ? "bg-gold-500/15" : "bg-night-800"}`}>
          <span className="text-2xl leading-none" aria-hidden>
            {streak.current ? "🔥" : "✨"}
          </span>
          <span className="mt-1 text-lg leading-none font-extrabold text-white tabular-nums">{streak.current}</span>
        </div>
        <div>
          <p className="font-bold text-white">
            {streak.current === 0 ? "Start a streak today" : `${streak.current}-day streak`}
          </p>
          <p className="text-xs text-ink-300">
            {streak.current === 0 && streak.best > 0
              ? "Welcome back — any question today starts a new run."
              : streak.best > 1
                ? `Best: ${streak.best} days · a little most days helps you remember`
                : "A little most days helps you remember."}
          </p>
          <ol className="mt-2 flex gap-1.5" aria-label="Last 7 days">
            {streak.week.map((w) => (
              <li key={w.day} className="flex flex-col items-center gap-1" title={w.day}>
                <span className={`h-2.5 w-2.5 rounded-full ${w.active ? "bg-gold-400" : "bg-night-600"}`} aria-label={`${w.day}: ${w.active ? "learned" : "no activity"}`} />
                <span className="text-[9px] text-ink-400">{DAY_LETTER[new Date(`${w.day}T12:00:00Z`).getUTCDay()]}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="sm:border-l sm:border-indigo-glow/15 sm:pl-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-400">Lesson of the day</p>
          <p className="text-xs text-ink-300 tabular-nums">
            {goalMet ? "Daily goal done ✓" : `${done}/${DAILY_GOAL} questions today`}
          </p>
        </div>
        <div className="mt-2">
          <ProgressBar value={(done / DAILY_GOAL) * 100} label="Daily goal" />
        </div>
        <p className="mt-3 text-sm text-ink-100">{focus.text}</p>
        <ButtonLink href={focus.href} size="sm" variant="secondary" className="mt-3">
          {focus.cta} <ArrowRight className="h-4 w-4" />
        </ButtonLink>
      </div>
    </Card>
  );
}
