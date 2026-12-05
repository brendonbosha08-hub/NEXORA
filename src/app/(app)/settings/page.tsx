import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { getProfile } from "@/server/auth/profile";
import { Card, PageSkeleton, SectionTitle } from "@/components/ui/card";
import { SettingsForm } from "@/components/layout/settings-form";
import { MotionToggle } from "@/components/layout/motion-toggle";
import { LockIcon, WhatsAppIcon } from "@/components/ui/icons";
import { signOutAction } from "@/server/auth/actions";
import { formatDate } from "@/lib/time";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <SectionTitle eyebrow="Settings" title="Account, privacy and WhatsApp" />
      <Suspense fallback={<PageSkeleton />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const user = await requireUser();
  const { profile, consents } = await getProfile(user.id);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <h2 className="mb-4 font-bold text-white">Learning preferences</h2>
        <SettingsForm displayName={user.displayName} form={profile?.form ?? null} language={profile?.preferredLanguage ?? "en"} />
      </Card>

      <div className="space-y-4">
        <Card>
          <div className="flex items-center gap-2">
            <WhatsAppIcon className="h-5 w-5 text-ok" />
            <h2 className="font-bold text-white">WhatsApp linking</h2>
          </div>
          <p className="mt-2 text-sm text-ink-300">
            You’ll link WhatsApp with a short one-time code from this page — never by phone number alone — and continue the same lessons there.
          </p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-gold-500/10 px-3 py-1 text-xs font-semibold text-gold-400">
            <LockIcon className="h-3.5 w-3.5" /> Not available yet — WhatsApp is not connected in this release
          </p>
        </Card>

        <Card>
          <h2 className="mb-3 font-bold text-white">Display</h2>
          <MotionToggle />
        </Card>

        <Card>
          <h2 className="font-bold text-white">Privacy</h2>
          <p className="mt-2 text-sm text-ink-300">
            NEXORA stores your first name, username, age group, learning preferences and your answers — only what’s needed to teach you.
            We don’t collect your phone number, school or exact birthday.
          </p>
          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-400">Consent on record</h3>
          <ul className="mt-2 space-y-1 text-sm text-ink-200">
            {consents.map((c) => (
              <li key={c.id}>
                {c.consentType === "guardian" ? `Parent/guardian consent (${c.guardianName})` : c.consentType === "terms" ? "Terms of use" : "Privacy notice"} ·{" "}
                <span className="text-ink-400">
                  {c.version}, {formatDate(c.createdAt)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-400">Self-service data download and account deletion are planned for the next release.</p>
          <form action={signOutAction} className="mt-4">
            <button className="focus-ring rounded-full border border-indigo-glow/30 px-4 py-2 text-sm text-ink-200 hover:bg-white/5">Sign out</button>
          </form>
        </Card>
      </div>
    </div>
  );
}
