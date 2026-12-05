import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/session";
import { classActivity, getClassInsights, teacherClasses, type ClassInsights } from "@/server/classes/insights";
import { Card, EmptyState, PageSkeleton, SectionTitle } from "@/components/ui/card";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { timeAgo } from "@/lib/time";
import { SAMPLE_SIMULATED_COUNT } from "@/server/classes/sample";
import { openReports } from "@/server/account/reports";
import { resolveReportsAction } from "@/server/account/actions";
import { RichText } from "@/components/learning/rich-text";

export const metadata: Metadata = { title: "Teacher view" };

const STATE_TEXT: Record<string, string> = {
  diagnosing: "started the diagnostic on",
  learning: "is learning",
  practising: "is practising",
  provisional: "is nearly there on",
  verified: "verified",
  revision_due: "is due to revise",
  not_started: "reset",
};

export default function TeachPage(props: PageProps<"/teach">) {
  return (
    <>
      <SectionTitle eyebrow="Teacher view" title="Class misconception map">
        What your class misunderstands, who needs help, and what to re-teach tomorrow — built from every answer your learners give in the app and on
        WhatsApp.
      </SectionTitle>
      <Suspense fallback={<PageSkeleton />}>
        <Teach searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

async function Teach({ searchParams }: { searchParams: PageProps<"/teach">["searchParams"] }) {
  const user = await requireUser();
  if (user.role !== "teacher" && user.role !== "admin")
    return (
      <EmptyState title="This page is for teachers">
        During the pilot, teacher accounts are set up by the NEXORA team. To look around, sign out and choose <strong>Try as a teacher</strong> on the
        home page.
      </EmptyState>
    );
  const list = await teacherClasses(user.id);
  if (!list.length) return <EmptyState title="No classes yet">You haven&apos;t been added to a class yet.</EmptyState>;
  const sp = await searchParams;
  const wanted = typeof sp.class === "string" ? sp.class : undefined;
  const current = list.find((c) => c.id === wanted) ?? list[0];
  const [data, feed, reports] = await Promise.all([getClassInsights(user.id, current.id), classActivity(user.id, current.id), openReports()]);
  if (!data) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {list.map((c) => (
            <Link
              key={c.id}
              href={`/teach?class=${c.id}`}
              className={`focus-ring rounded-full border px-3 py-1.5 text-sm font-semibold ${c.id === current.id ? "border-cyan-glow/60 bg-cyan-glow/10 text-white" : "border-indigo-glow/30 text-ink-300 hover:text-white"}`}
            >
              {c.name} · {c.members}
            </Link>
          ))}
        </div>
        <LiveRefresh />
      </div>

      {data.cls.isSample && (
        <p className="rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-sm text-gold-400">
          <strong>Sample class.</strong> {data.totals.simulated} learners here are <em>simulated</em>: scripted learners answered through the same
          learning engine real learners use, so every number below is computed from real evidence records. Anyone who taps <strong>Try as a learner</strong>{" "}
          joins this class, and their answers appear here within seconds. Learners join a class with the code{" "}
          <span className="font-mono font-bold text-white">{data.cls.joinCode}</span> in Settings.
        </p>
      )}

      {data.cls.isSample && data.totals.simulated < SAMPLE_SIMULATED_COUNT && (
        <p role="status" className="rounded-xl border border-cyan-glow/30 bg-cyan-glow/10 px-4 py-3 text-sm text-ink-100">
          The simulated learners are still working through their lessons ({data.totals.simulated} of {SAMPLE_SIMULATED_COUNT} so far). This page
          updates by itself.
        </p>
      )}
      <Totals d={data} />
      {data.plan && <Plan plan={data.plan} />}

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <MisconceptionMap d={data} />
        <Card>
          <h2 className="font-bold text-white">Live learning feed</h2>
          <p className="mt-1 text-xs text-ink-400">Mastery changes, newest first, with the engine&apos;s reason.</p>
          {feed.length ? (
            <ol className="mt-4 space-y-3">
              {feed.map((f, i) => (
                <li key={i} className="border-l-2 border-indigo-glow/40 pl-3 text-sm">
                  <p className="text-ink-100">
                    <strong className="text-white">{f.name}</strong>
                    {f.kind === "simulated" && <span className="ml-1 text-[10px] uppercase text-ink-400">sim</span>} {STATE_TEXT[f.toState] ?? f.toState}{" "}
                    <span className="text-cyan-glow">{f.objective}</span>
                  </p>
                  <p className="text-xs text-ink-400">
                    {f.reason} · {timeAgo(f.at)}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-sm text-ink-300">No activity yet.</p>
          )}
        </Card>
      </div>

      <Objectives d={data} />
      <Learners d={data} />
      <Reports reports={reports} canResolve={user.accountKind === "standard"} />
    </div>
  );
}

function Reports({ reports, canResolve }: { reports: Awaited<ReturnType<typeof openReports>>; canResolve: boolean }) {
  return (
    <Card>
      <h2 className="font-bold text-white">Questions learners reported</h2>
      <p className="mt-1 text-xs text-ink-400">
        Learners can flag a question that looks wrong. Reports are anonymous here. A reviewer corrects the question in the curriculum and publishes a new
        version{canResolve ? ", then marks the report" : ""}.
      </p>
      {reports.length ? (
        <ul className="mt-4 space-y-3">
          {reports.map((r) => (
            <li key={r.questionId} className="rounded-xl bg-night-800/70 p-3 text-sm">
              <p className="text-xs text-ink-400">
                <span className="font-mono">{r.code}</span> · {r.topic} · <strong className="text-gold-400">{r.reports} report{r.reports === 1 ? "" : "s"}</strong>
              </p>
              <RichText body={r.stem} className="mt-1 text-sm" />
              <p className="mt-1 text-xs text-ink-300">{[...new Set(r.reasons)].join(" · ")}</p>
              {r.notes.map((n, i) => (
                <p key={i} className="mt-1 border-l-2 border-indigo-glow/40 pl-2 text-xs text-ink-200">
                  “{n}”
                </p>
              ))}
              {canResolve && (
                <form action={resolveReportsAction} className="mt-2 flex gap-2">
                  <input type="hidden" name="questionId" value={r.questionId} />
                  <button name="status" value="fixed" className="focus-ring rounded-full border border-ok/40 px-3 py-1 text-xs text-ok">
                    Fixed
                  </button>
                  <button name="status" value="not_a_problem" className="focus-ring rounded-full border border-indigo-glow/30 px-3 py-1 text-xs text-ink-300">
                    Not a problem
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-ink-300">No open reports.</p>
      )}
    </Card>
  );
}

function Totals({ d }: { d: ClassInsights }) {
  const tiles = [
    { label: "Learners", value: d.totals.learners },
    { label: "Answers checked", value: d.totals.answers },
    { label: "Misconceptions caught", value: d.totals.misconceptionsCaught },
    { label: "Misconceptions resolved", value: d.totals.resolved, hint: "learners who held one and no longer do" },
    { label: "Objectives verified", value: `${d.totals.verified}/${d.totals.objectiveSlots}` },
  ];
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {tiles.map((t) => (
        <li key={t.label} className="surface p-4" title={t.hint}>
          <p className="text-2xl font-extrabold text-white tabular-nums">{t.value}</p>
          <p className="text-xs text-ink-300">{t.label}</p>
        </li>
      ))}
    </ul>
  );
}

function Plan({ plan }: { plan: NonNullable<ClassInsights["plan"]> }) {
  return (
    <Card glow>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-400">Suggested for tomorrow</p>
      <h2 className="mt-1 text-xl font-extrabold text-white">
        Re-teach: “{plan.label}”
      </h2>
      <p className="mt-2 text-sm text-ink-200">
        <strong className="text-white">{plan.learners}</strong> learner{plan.learners === 1 ? " still holds" : "s still hold"} this misconception
        ({plan.where}).
        {plan.reteach && (
          <>
            {" "}
            NEXORA&apos;s remediation note <strong className="text-cyan-glow">“{plan.reteach}”</strong> is a ready-made starting point for a 10-minute
            whole-class explanation.
          </>
        )}
      </p>
      {plan.names.length > 0 && (
        <p className="mt-2 text-xs text-ink-400">
          Check in with: {plan.names.slice(0, 8).join(", ")}
          {plan.names.length > 8 ? ` and ${plan.names.length - 8} more` : ""}
        </p>
      )}
    </Card>
  );
}

function MisconceptionMap({ d }: { d: ClassInsights }) {
  return (
    <Card>
      <h2 className="font-bold text-white">Misconception map</h2>
      <p className="mt-1 text-xs text-ink-400">Share of the class that showed each misconception · solid = still held, light = resolved since.</p>
      {d.misconceptions.length === 0 ? (
        <p className="mt-4 text-sm text-ink-300">No misconceptions detected yet.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {d.misconceptions.map((m) => {
            const n = d.totals.learners || 1;
            return (
              <li key={m.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-semibold text-white">{m.label}</p>
                  <p className="shrink-0 text-sm font-bold text-white tabular-nums">{m.percent}%</p>
                </div>
                <p className="text-[11px] text-ink-400">{m.where}</p>
                <div
                  className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-night-700"
                  role="img"
                  aria-label={`${m.learners} of ${d.totals.learners} learners showed this; ${m.stillActive} still hold it, ${m.resolved} resolved`}
                >
                  <span className="bg-bad" style={{ width: `${(m.stillActive / n) * 100}%` }} />
                  <span className="bg-ok/50" style={{ width: `${(m.resolved / n) * 100}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-ink-300">
                  {m.stillActive} still hold it · {m.resolved} resolved · seen {m.times}×
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function Objectives({ d }: { d: ClassInsights }) {
  const n = d.totals.learners || 1;
  return (
    <Card>
      <h2 className="font-bold text-white">Objectives across the class</h2>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-ink-300">
        <Legend className="bg-ok" label="Verified" />
        <Legend className="bg-cyan-glow" label="Practising / nearly there" />
        <Legend className="bg-warn" label="Learning" />
        <Legend className="bg-night-600" label="Not started" />
      </div>
      <ul className="mt-4 space-y-3">
        {d.objectives.map((o) => (
          <li key={o.id}>
            <p className="text-sm text-white">
              <span className="font-semibold">{o.label}</span> <span className="text-xs text-ink-400">· {o.subject} · {o.topic}</span>
            </p>
            <div className="mt-1 flex h-2.5 overflow-hidden rounded-full bg-night-700" role="img" aria-label={`${o.verified} verified, ${o.onTheWay} practising, ${o.learning} learning, ${o.notStarted} not started`}>
              <span className="bg-ok" style={{ width: `${(o.verified / n) * 100}%` }} />
              <span className="bg-cyan-glow" style={{ width: `${(o.onTheWay / n) * 100}%` }} />
              <span className="bg-warn" style={{ width: `${(o.learning / n) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${className}`} aria-hidden />
      {label}
    </span>
  );
}

function Learners({ d }: { d: ClassInsights }) {
  return (
    <Card>
      <h2 className="font-bold text-white">Learners</h2>
      <p className="mt-1 text-xs text-ink-400">Flagged when a learner holds two or more misconceptions, or is below 55% after five answers.</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="text-xs text-ink-400">
            <tr>
              <th className="py-2 pr-3 font-semibold">Learner</th>
              <th className="py-2 pr-3 font-semibold">Answers</th>
              <th className="py-2 pr-3 font-semibold">Accuracy</th>
              <th className="py-2 pr-3 font-semibold">Verified</th>
              <th className="py-2 font-semibold">Still holds</th>
            </tr>
          </thead>
          <tbody>
            {d.learners.map((l) => (
              <tr key={l.id} className="border-t border-indigo-glow/10 align-top">
                <td className="py-2 pr-3">
                  <span className="font-semibold text-white">{l.name}</span>
                  {l.kind === "simulated" && <span className="ml-1 text-[10px] uppercase text-ink-400">sim</span>}
                  {l.kind === "demo" && <span className="ml-1 text-[10px] uppercase text-gold-400">demo</span>}
                  {l.needsSupport && <span className="ml-2 rounded-full bg-bad/15 px-2 py-0.5 text-[10px] font-bold text-bad">needs support</span>}
                </td>
                <td className="py-2 pr-3 tabular-nums text-ink-200">{l.answers}</td>
                <td className="py-2 pr-3 tabular-nums text-ink-200">{l.accuracy === null ? "—" : `${l.accuracy}%`}</td>
                <td className="py-2 pr-3 tabular-nums text-ink-200">{l.verified}</td>
                <td className="py-2 text-xs text-ink-300">{l.activeMisconceptions.join(" · ") || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
