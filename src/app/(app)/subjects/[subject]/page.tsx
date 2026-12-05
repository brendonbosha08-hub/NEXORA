import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/server/auth/session";
import { getTopicTree } from "@/server/learning/queries";
import { startTopicAction } from "@/server/learning/actions";
import { Card, PageSkeleton } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { ProgressBar } from "@/components/ui/progress";
import { MasteryBadge } from "@/components/learning/mastery-badge";
import { ArrowRight, LockIcon } from "@/components/ui/icons";

export default function TopicExplorerPage({ params }: PageProps<"/subjects/[subject]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TopicExplorer params={params} />
    </Suspense>
  );
}

async function TopicExplorer({ params }: { params: Promise<{ subject: string }> }) {
  const user = await requireUser();
  const { subject: slug } = await params;
  const tree = await getTopicTree(slug, user.id);
  if (!tree) notFound();

  return (
    <div>
      <Link href="/subjects" className="focus-ring rounded text-sm text-ink-300 hover:text-white">
        ← Subjects
      </Link>
      <h1 className="mt-2 text-3xl font-extrabold text-white">{tree.subject.name}</h1>
      <p className="mt-1 text-ink-300">Topic explorer — prerequisites, learning objectives, and where to start.</p>

      {tree.units.map((unit) => (
        <section key={unit.id} className="mt-8" aria-labelledby={`unit-${unit.id}`}>
          <h2 id={`unit-${unit.id}`} className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
            {unit.title}
          </h2>
          <ol className="relative space-y-4 border-l border-indigo-glow/25 pl-6">
            {unit.topics.map((t) => (
              <li key={t.id} className="relative">
                <span
                  className={`absolute top-6 -left-[31px] h-3 w-3 rounded-full ring-4 ring-night-950 ${t.status === "available" ? "bg-cyan-glow" : "bg-night-500"}`}
                  aria-hidden
                />
                {t.status === "available" ? (
                  <Card glow>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-ink-400">Form {t.formLevel}</p>
                        <h3 className="text-lg font-bold text-white">{t.title}</h3>
                        <p className="mt-1 text-sm text-ink-300">{t.summary}</p>
                      </div>
                      <span className="text-sm font-semibold text-cyan-glow">{t.percent}%</span>
                    </div>
                    <div className="mt-4">
                      <ProgressBar value={t.percent} label={`${t.title} progress`} />
                    </div>
                    {t.prerequisites.length > 0 && (
                      <p className="mt-4 text-sm text-ink-300">
                        <span className="font-semibold text-ink-200">Builds on:</span> {t.prerequisites.join(", ")}
                      </p>
                    )}
                    <h4 className="mt-4 text-sm font-semibold text-ink-200">Learning objectives</h4>
                    <ul className="mt-2 space-y-2">
                      {t.objectives.map((o) => {
                        const p = t.progress.find((x) => x.id === o.id);
                        return (
                          <li key={o.id} className="flex flex-col gap-1 rounded-xl bg-night-800/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                            <span className="text-sm text-ink-200">{o.statement}</span>
                            <MasteryBadge state={p?.state ?? "not_started"} className="self-start sm:self-auto" />
                          </li>
                        );
                      })}
                    </ul>
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      {t.activeSessionId ? (
                        <ButtonLink href={`/learn/${t.activeSessionId}`}>
                          Resume <ArrowRight className="h-5 w-5" />
                        </ButtonLink>
                      ) : (
                        <form action={startTopicAction}>
                          <input type="hidden" name="topicId" value={t.id} />
                          <SubmitButton pendingText="Starting…">
                            {t.percent > 0 ? "Continue topic" : "Start with a diagnostic"} <ArrowRight className="h-5 w-5" />
                          </SubmitButton>
                        </form>
                      )}
                      <a href={`/notes/${t.slug}`} className="focus-ring rounded-full border border-indigo-glow/30 px-4 py-2 text-sm font-semibold text-ink-100 hover:bg-white/5">
                        📖 Study notes · save offline
                      </a>
                      {t.reviewStatus !== "reviewed" && (
                        <span className="text-xs text-ink-400">Pilot content — awaiting teacher review</span>
                      )}
                    </div>
                  </Card>
                ) : (
                  <div className="surface flex items-center justify-between gap-3 p-5 opacity-70">
                    <div>
                      <h3 className="font-semibold text-ink-200">{t.title}</h3>
                      <p className="text-sm text-ink-400">{t.summary}</p>
                    </div>
                    <span className="flex shrink-0 items-center gap-1.5 text-xs text-ink-400">
                      <LockIcon className="h-4 w-4" /> In preparation
                    </span>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
