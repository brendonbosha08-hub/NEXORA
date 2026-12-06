import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { getPassport } from "@/server/learning/queries";
import { Card, EmptyState, PageSkeleton, SectionTitle } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { MasteryBadge, MASTERY_LABEL } from "@/components/learning/mastery-badge";
import { formatDate } from "@/lib/time";
import { MASTERY_CONFIG, MASTERY_RULES_VERSION } from "@/server/learning/mastery";
import { getProgressTrend } from "@/server/learning/trend";
import { TrendCharts } from "@/components/progress/trend-charts";

export const metadata: Metadata = { title: "Progress & Mastery Passport" };

export default function ProgressPage() {
  return (
    <>
      <SectionTitle eyebrow="Mastery Passport" title="Your progress, with the evidence">
        Mastery here is calculated by NEXORA’s rules from your saved answers — never by an AI’s opinion. Every change shows why it happened.
      </SectionTitle>
      <Suspense fallback={<PageSkeleton />}>
        <Passport />
      </Suspense>
    </>
  );
}

async function Passport() {
  const user = await requireUser();
  const [topics, trend] = await Promise.all([getPassport(user.id), getProgressTrend(user.id)]);
  const totalObjectives = topics.reduce((n, t) => n + t.objectives.length, 0);
  const any = topics.some((t) => t.objectives.some((o) => o.answers.length));
  if (!any)
    return (
      <EmptyState title="No evidence yet" action={<ButtonLink href="/subjects">Start a topic</ButtonLink>}>
        Once you answer questions, each objective will show its mastery state, the answers behind it and when it changed.
      </EmptyState>
    );

  return (
    <div className="space-y-8">
      <Card>
        <h2 className="font-bold text-white">Your last 8 weeks</h2>
        <p className="mt-1 text-xs text-ink-400">Built from your saved answers and mastery changes, on the web and WhatsApp. Tap a week for details.</p>
        <div className="mt-4">
          <TrendCharts weeks={trend} totalObjectives={totalObjectives} />
        </div>
      </Card>
      {topics.map((t) => (
        <section key={t.topic.id} aria-labelledby={`t-${t.topic.id}`}>
          <h2 id={`t-${t.topic.id}`} className="mb-3 text-lg font-bold text-white">
            {t.topic.title}
          </h2>
          <div className="space-y-4">
            {t.objectives.map((o) => {
              const correct = o.answers.filter((a) => a.isCorrect).length;
              const independent = o.answers.filter((a) => a.isCorrect && a.independent).length;
              return (
                <Card key={o.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-bold text-white">{o.shortLabel}</h3>
                      <p className="mt-0.5 text-sm text-ink-300">{o.statement}</p>
                    </div>
                    <MasteryBadge state={o.state} />
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <Stat label="Answers" value={o.answers.length} />
                    <Stat label="Correct" value={correct} />
                    <Stat label="Independent correct" value={independent} />
                    <Stat label="Next review" value={o.nextReviewAt ? formatDate(o.nextReviewAt) : "—"} />
                  </dl>

                  {o.activeMisconceptions.length > 0 && (
                    <p className="mt-3 rounded-xl bg-gold-500/10 px-3 py-2 text-sm text-gold-400">
                      Misconception to resolve: {o.activeMisconceptions.join("; ")}
                    </p>
                  )}

                  {o.events.length > 0 && (
                    <details className="group mt-4" open={o.events.length <= 3}>
                      <summary className="focus-ring cursor-pointer rounded text-sm font-semibold text-cyan-glow">
                        Why the status changed ({o.events.length})
                      </summary>
                      <ol className="mt-3 space-y-3 border-l border-indigo-glow/30 pl-4">
                        {o.events.map((e) => (
                          <li key={e.id} className="text-sm">
                            <p className="text-ink-100">
                              {MASTERY_LABEL[e.fromState]} → <span className="font-semibold">{MASTERY_LABEL[e.toState]}</span>
                              <span className="ml-2 text-xs text-ink-400">{formatDate(e.createdAt)}</span>
                            </p>
                            <p className="text-ink-300">{e.reason}</p>
                            <p className="text-xs text-ink-400">
                              Based on {e.evidenceAnswerIds.length} answer{e.evidenceAnswerIds.length === 1 ? "" : "s"} · {e.rulesVersion}
                            </p>
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}

                  {o.answers.length > 0 && (
                    <details className="mt-3">
                      <summary className="focus-ring cursor-pointer rounded text-sm font-semibold text-cyan-glow">Evidence history</summary>
                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full min-w-[520px] text-left text-xs">
                          <thead className="text-ink-400">
                            <tr>
                              <th className="py-1.5 pr-3 font-semibold">When</th>
                              <th className="py-1.5 pr-3 font-semibold">Stage</th>
                              <th className="py-1.5 pr-3 font-semibold">Question</th>
                              <th className="py-1.5 pr-3 font-semibold">Result</th>
                              <th className="py-1.5 pr-3 font-semibold">Hints</th>
                              <th className="py-1.5 font-semibold">Channel</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-indigo-glow/10 text-ink-200">
                            {o.answers.map((a) => (
                              <tr key={a.id}>
                                <td className="py-1.5 pr-3 whitespace-nowrap">{formatDate(a.createdAt)}</td>
                                <td className="py-1.5 pr-3 capitalize">{a.phase}</td>
                                <td className="py-1.5 pr-3 font-mono text-[11px]">{a.code}</td>
                                <td className={`py-1.5 pr-3 font-semibold ${a.isCorrect ? "text-ok" : "text-bad"}`}>
                                  {a.isCorrect ? "Correct" : a.misconceptionId ? "Misconception" : "Incorrect"}
                                </td>
                                <td className="py-1.5 pr-3">{a.hintsUsed}</td>
                                <td className="py-1.5">{a.channel === "whatsapp" ? "WhatsApp" : "Web"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  )}
                </Card>
              );
            })}
          </div>
        </section>
      ))}
      <Card>
        <h2 className="text-sm font-bold text-white">How mastery is decided ({MASTERY_RULES_VERSION})</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-300">
          <li>
            <b className="text-ink-100">Provisional:</b> at least {MASTERY_CONFIG.minIndependentCorrect} of your last {MASTERY_CONFIG.window} practice answers
            correct without hints, on different questions, with no unresolved misconception.
          </li>
          <li>
            <b className="text-ink-100">Verified:</b> then a fresh question answered correctly with no hints.
          </li>
          <li>
            <b className="text-ink-100">Revision due:</b> spaced reviews after {MASTERY_CONFIG.reviewIntervalsDays.join(", ")} days keep it secure; a wrong review answer sends it back to practice.
          </li>
          <li>Pilot thresholds — to be calibrated with teachers.</li>
        </ul>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-night-800/70 p-3">
      <dt className="text-xs text-ink-400">{label}</dt>
      <dd className="mt-0.5 font-bold text-white">{value}</dd>
    </div>
  );
}
