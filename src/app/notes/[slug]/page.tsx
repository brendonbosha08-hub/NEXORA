import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Logo } from "@/components/ui/logo";
import { RichText } from "@/components/learning/rich-text";
import { SaveOfflineButton } from "@/components/offline/save-offline";
import { getTopicNotes } from "@/server/learning/notes";

export const metadata: Metadata = { title: "Study notes" };

const KIND_LABEL: Record<string, string> = {
  explanation: "Explanation",
  local_example: "🇿🇼 Local example",
  worked_example: "Worked example",
  alt_explanation: "Another way to see it",
  summary: "Quick recap",
};

/**
 * Public study notes (curriculum content only, no learner data) so they can be saved on the device
 * and read offline. Answering questions still needs a connection: that is where evidence is recorded.
 */
export default function NotesPage(props: PageProps<"/notes/[slug]">) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
        <a href="/dashboard" className="focus-ring rounded-lg">
          <Logo tagline={false} />
        </a>
        <a href="/dashboard" className="focus-ring rounded-lg px-2 py-1 text-sm text-ink-300 hover:text-white">
          Back to NEXORA
        </a>
      </header>
      <main id="main" className="mx-auto max-w-3xl px-5 pb-16">
        <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-night-700/60" />}>
          <Notes params={props.params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Notes({ params }: { params: PageProps<"/notes/[slug]">["params"] }) {
  await connection();
  const { slug } = await params;
  const n = await getTopicNotes(slug);
  if (!n) notFound();
  return (
    <article>
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-400">
        Study notes · {n.subject.name}
      </p>
      <h1 className="mt-1 text-3xl font-extrabold text-white">{n.topic.title}</h1>
      <p className="mt-2 text-ink-300">{n.topic.summary}</p>
      <div className="mt-4 rounded-2xl border border-indigo-glow/20 bg-night-900/60 p-4">
        <SaveOfflineButton path={`/notes/${n.topic.slug}`} title={`${n.topic.title} (${n.subject.name})`} />
        <p className="mt-2 text-xs text-ink-400">
          Saved notes open without data — handy during load-shedding. Answering questions still needs a connection, because that&apos;s where your progress is
          recorded.
        </p>
      </div>
      {n.objectives.map((o, i) => (
        <section key={o.id} className="mt-10" aria-labelledby={`obj-${o.id}`}>
          <h2 id={`obj-${o.id}`} className="text-xl font-extrabold text-white">
            {i + 1}. {o.label}
          </h2>
          <p className="mt-1 text-sm text-ink-300">{o.statement}</p>
          {o.chunks.map((c) => (
            <div key={c.title} className="surface mt-4 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-cyan-glow">{KIND_LABEL[c.kind] ?? c.kind}</p>
              <h3 className="mt-1 font-bold text-white">{c.title}</h3>
              <RichText body={c.body} className="mt-2" />
            </div>
          ))}
          {o.examples.length > 0 && (
            <div className="surface mt-4 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-gold-400">Try it, then check</p>
              <ol className="mt-3 space-y-4">
                {o.examples.map((q, j) => (
                  <li key={j}>
                    <RichText body={q.stem} />
                    <details className="mt-2 rounded-xl bg-night-800/70 px-3 py-2 text-sm">
                      <summary className="cursor-pointer font-semibold text-cyan-glow">Show the solution</summary>
                      <RichText body={q.solution} className="mt-2" />
                    </details>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      ))}
      {n.topic.reviewStatus !== "reviewed" && (
        <p className="mt-10 text-xs text-ink-400">Pilot content — awaiting review by a ZIMSEC {n.subject.name} teacher.</p>
      )}
    </article>
  );
}
