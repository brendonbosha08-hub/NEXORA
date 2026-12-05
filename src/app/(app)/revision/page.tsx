import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { getRevisionItems, getUpcomingReviews } from "@/server/learning/queries";
import { startRevisionAction } from "@/server/learning/actions";
import { Card, EmptyState, PageSkeleton, SectionTitle } from "@/components/ui/card";
import { SavedLessonsList } from "@/components/offline/save-offline";
import { ButtonLink } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { MasteryBadge } from "@/components/learning/mastery-badge";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Revision centre" };

export default function RevisionPage() {
  return (
    <>
      <SectionTitle eyebrow="Revision centre" title="Target what needs it">
        Weak objectives and spaced reviews are chosen from your evidence. Finishing a revision updates your learning record.
      </SectionTitle>
      <Card className="mb-4">
        <h2 className="font-bold text-white">📖 Saved for offline</h2>
        <p className="mt-1 mb-3 text-xs text-ink-400">Study notes saved on this phone open without data.</p>
        <SavedLessonsList empty="Nothing saved yet. Open a topic's study notes and tap “Save for offline”." />
      </Card>
      <Suspense fallback={<PageSkeleton />}>
        <Revision />
      </Suspense>
    </>
  );
}

async function Revision() {
  const user = await requireUser();
  const [items, upcoming] = await Promise.all([getRevisionItems(user.id), getUpcomingReviews(user.id)]);
  return (
    <div className="space-y-6">
      {items.length === 0 ? (
        <EmptyState title="Nothing to revise right now" action={<ButtonLink href="/subjects" variant="secondary">Explore topics</ButtonLink>}>
          When an objective is weak, has a misconception, or is due for a spaced review, it will appear here.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {items.map((it) => (
            <li key={it.objectiveId}>
              <Card className="flex h-full flex-col">
                <div className="flex items-start justify-between gap-2">
                  <span className={`text-xs font-bold uppercase tracking-wider ${it.kind === "review_due" ? "text-warn" : "text-cyan-glow"}`}>
                    {it.kind === "review_due" ? "Spaced review due" : "Needs practice"}
                  </span>
                  <MasteryBadge state={it.state} />
                </div>
                <h2 className="mt-2 font-bold text-white">{it.label}</h2>
                <p className="text-xs text-ink-400">{it.topicTitle}</p>
                <p className="mt-2 flex-1 text-sm text-ink-300">{it.why}</p>
                <form action={startRevisionAction} className="mt-4">
                  <input type="hidden" name="topicId" value={it.topicId} />
                  <input type="hidden" name="objectiveId" value={it.objectiveId} />
                  <SubmitButton size="sm" pendingText="Starting…">
                    Revise now
                  </SubmitButton>
                </form>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {upcoming.length > 0 && (
        <Card>
          <h2 className="font-bold text-white">Upcoming reviews</h2>
          <ul className="mt-3 divide-y divide-indigo-glow/10 text-sm">
            {upcoming.map((u) => (
              <li key={u.label} className="flex justify-between py-2">
                <span className="text-ink-200">{u.label}</span>
                <span className="text-ink-400">{formatDate(u.nextReviewAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
