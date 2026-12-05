import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { getSubjectsWithProgress } from "@/server/learning/queries";
import { PageSkeleton, SectionTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import { ArrowRight, AtomIcon, PiIcon } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Subjects" };

export default function SubjectsPage() {
  return (
    <>
      <SectionTitle eyebrow="ZIMSEC O-Level" title="Choose a subject">
        Mathematics and Physics are the first two subjects. Topics are added as their content is reviewed.
      </SectionTitle>
      <Suspense fallback={<PageSkeleton />}>
        <Subjects />
      </Suspense>
    </>
  );
}

async function Subjects() {
  const user = await requireUser();
  const subjects = await getSubjectsWithProgress(user.id);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {subjects.map((s) => {
        const Icon = s.code === "PHYS" ? AtomIcon : PiIcon;
        return (
          <Link key={s.id} href={`/subjects/${s.slug}`} className="focus-ring surface group block rounded-[var(--radius-card)] p-6 transition hover:surface-glow">
            <div className="flex items-start justify-between">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-glow/40 to-cyan-glow/30 text-cyan-glow">
                <Icon className="h-8 w-8" />
              </span>
              <ArrowRight className="h-6 w-6 text-ink-400 transition group-hover:translate-x-1 group-hover:text-cyan-glow" />
            </div>
            <h2 className="mt-5 text-xl font-bold text-white">{s.name}</h2>
            <p className="text-sm text-ink-300">{s.description}</p>
            <div className="mt-5">
              <ProgressBar value={s.percent} label={`${s.name} progress`} />
              <p className="mt-2 text-xs text-ink-400">
                {s.percent}% · {s.availableCount} of {s.topicCount} topics available now
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
