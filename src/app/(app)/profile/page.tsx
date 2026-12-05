import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { getProfile } from "@/server/auth/profile";
import { getDashboard } from "@/server/learning/queries";
import { Card, PageSkeleton, SectionTitle } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { MasteryBadge } from "@/components/learning/mastery-badge";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Learning profile" };

const LANG = { en: "English", sn: "Shona", nd: "Ndebele" } as const;
const PREF: Record<string, string> = {
  examples_first: "Examples first",
  explanation_first: "Explanation first",
  practice_first: "Practice first",
};

export default function ProfilePage() {
  return (
    <>
      <SectionTitle eyebrow="Learning DNA" title="Your learning profile">
        Built from what you’ve shown, not just what you’ve told us.
      </SectionTitle>
      <Suspense fallback={<PageSkeleton />}>
        <Profile />
      </Suspense>
    </>
  );
}

async function Profile() {
  const user = await requireUser();
  const [{ profile, answerCount, sessionCount }, d] = await Promise.all([getProfile(user.id), getDashboard(user.id)]);
  const objs = d.topics.flatMap((t) => t.objs);
  const strengths = objs.filter((o) => o.state === "verified" || o.state === "provisional");
  const gaps = objs.filter((o) => ["learning", "practising", "diagnosing"].includes(o.state));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-indigo-glow to-cyan-glow text-2xl font-extrabold text-night-950">
            {user.displayName.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <h2 className="text-xl font-bold text-white">{user.displayName}</h2>
            <p className="text-sm text-ink-300">@{user.username}</p>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
          <Item label="Level" value={`ZIMSEC O-Level${profile?.form ? `, Form ${profile.form}` : ""}`} />
          <Item label="Preferred language" value={LANG[profile?.preferredLanguage ?? "en"]} />
          <Item label="Study preference" value={PREF[profile?.studyPreference ?? ""] ?? "—"} />
          <Item label="Joined" value={formatDate(profile?.updatedAt ?? null).split(",")[0]} />
        </dl>
        {profile?.goals?.length ? (
          <div className="mt-4">
            <p className="text-xs text-ink-400">Goals</p>
            <ul className="mt-1 flex flex-wrap gap-2">
              {profile.goals.map((g) => (
                <li key={g} className="rounded-full bg-night-700 px-3 py-1 text-xs text-ink-200">
                  {g}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <ButtonLink href="/settings" variant="secondary" size="sm" className="mt-5">
          Edit settings
        </ButtonLink>
      </Card>

      <Card>
        <h2 className="font-bold text-white">Learning history</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <Item label="Learning sessions" value={String(sessionCount)} />
          <Item label="Answers saved" value={String(answerCount)} />
          <Item label="Verified objectives" value={`${d.stats.verified} / ${d.stats.objectives}`} />
          <Item label="Accuracy" value={d.stats.accuracy === null ? "—" : `${d.stats.accuracy}%`} />
        </dl>
        <p className="mt-3 text-xs text-ink-400">
          Self-rated confidence at sign-up — Physics {profile?.confidence?.physics ?? "—"}/5, Mathematics {profile?.confidence?.mathematics ?? "—"}/5.
        </p>
      </Card>

      <Card>
        <h2 className="font-bold text-white">Strengths</h2>
        {strengths.length ? (
          <ul className="mt-3 space-y-2">
            {strengths.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-2 text-sm text-ink-200">
                {o.label} <MasteryBadge state={o.state} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-300">Strengths appear once you show them independently in practice.</p>
        )}
      </Card>
      <Card>
        <h2 className="font-bold text-white">Gaps to work on</h2>
        {gaps.length ? (
          <ul className="mt-3 space-y-2">
            {gaps.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-2 text-sm text-ink-200">
                {o.label} <MasteryBadge state={o.state} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-ink-300">No open gaps right now.</p>
        )}
      </Card>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-night-800/70 p-3">
      <dt className="text-xs text-ink-400">{label}</dt>
      <dd className="mt-0.5 font-semibold text-white">{value}</dd>
    </div>
  );
}
