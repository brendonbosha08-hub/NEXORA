import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { getProfile } from "@/server/auth/profile";
import { Card, PageSkeleton, SectionTitle } from "@/components/ui/card";
import { SettingsForm } from "@/components/layout/settings-form";
import { MotionToggle } from "@/components/layout/motion-toggle";
import { WhatsAppIcon } from "@/components/ui/icons";
import { signOutAction } from "@/server/auth/actions";
import { formatDate } from "@/lib/time";
import { WhatsAppLink } from "@/components/layout/whatsapp-link";
import { getWhatsAppLink } from "@/server/channels/linking";
import { whatsappAvailable, whatsappDisplayNumber } from "@/server/channels/status";
import { ClassJoinForm } from "@/components/layout/class-join";
import { ChangePasswordForm, DeleteAccountForm } from "@/components/account/account-controls";
import { ReminderSettings } from "@/components/reminders/reminder-settings";
import { getReminderState, REMINDER_TIME } from "@/server/reminders/reminders";
import { leaveClassAction } from "@/server/classes/actions";
import { db } from "@/server/db/client";
import { classes, classMembers } from "@/server/db/schema";
import { eq } from "drizzle-orm";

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
  const waOn = whatsappAvailable();
  const waLink = waOn ? await getWhatsAppLink(user.id) : null;
  const reminders = await getReminderState(user.id);
  const myClasses = await db
    .select({ id: classes.id, name: classes.name })
    .from(classMembers)
    .innerJoin(classes, eq(classes.id, classMembers.classId))
    .where(eq(classMembers.learnerId, user.id));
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
            Continue the same lessons on WhatsApp — same progress, same Mastery Passport. You link it with a one-time code from this page, never by phone
            number alone.
          </p>
          {waOn ? (
            <WhatsAppLink
              linked={waLink ? { linkedAt: waLink.linkedAt.toISOString(), lastInboundAt: waLink.lastInboundAt?.toISOString() ?? null } : null}
              number={whatsappDisplayNumber()}
              minor={profile?.ageBand === "13-15"}
            />
          ) : (
            <>
              <WhatsAppLink linked={null} number={null} minor={profile?.ageBand === "13-15"} preview />
            </>
          )}
        </Card>

        <Card>
          <h2 className="font-bold text-white">My class</h2>
          <p className="mt-2 text-sm text-ink-300">
            Join your teacher&apos;s class so they can see which ideas the class finds hard and plan lessons around them. Your teacher sees your
            answers, mastery and any misconceptions NEXORA spotted — nothing else.
          </p>
          {myClasses.length > 0 && (
            <ul className="mt-3 space-y-2">
              {myClasses.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl bg-night-800/70 px-3 py-2 text-sm">
                  <span className="font-semibold text-white">{c.name}</span>
                  <form action={leaveClassAction}>
                    <input type="hidden" name="classId" value={c.id} />
                    <button className="focus-ring rounded-lg px-2 py-1 text-xs text-ink-400 hover:text-white">Leave</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <ClassJoinForm />
        </Card>

        <Card>
          <h2 className="font-bold text-white">Study reminders</h2>
          <p className="mt-2 text-sm text-ink-300">
            Off unless you turn them on. At most one notification a day, at {REMINDER_TIME} (Harare time), and only on days you haven&apos;t studied
            yet. No messages about losing streaks, and you can turn them off any time.
          </p>
          <ReminderSettings enabled={reminders.enabled && reminders.devices > 0} publicKey={reminders.publicKey} />
          <p className="mt-3 text-xs text-ink-400">Reminders come to this browser or installed app. WhatsApp reminders aren&apos;t available yet.</p>
        </Card>

        <Card>
          <h2 className="font-bold text-white">Your data and account</h2>
          <p className="mt-2 text-sm text-ink-300">Download a copy of everything NEXORA stores about you, or delete your account.</p>
          <a
            href="/account/export"
            download
            className="focus-ring mt-3 inline-flex rounded-full border border-indigo-glow/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/5"
          >
            ⬇ Download my data
          </a>
          {user.accountKind === "standard" && (
            <details className="mt-4">
              <summary className="focus-ring cursor-pointer rounded-lg text-sm font-semibold text-cyan-glow">Change password</summary>
              <div className="mt-3">
                <ChangePasswordForm />
              </div>
            </details>
          )}
          <div className="mt-4">
            <DeleteAccountForm needsPassword={user.accountKind === "standard"} />
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 font-bold text-white">Display</h2>
          <MotionToggle />
        </Card>

        <Card>
          <h2 className="font-bold text-white">Privacy</h2>
          <p className="mt-2 text-sm text-ink-300">
            NEXORA stores your first name, username, age group, learning preferences and your answers — only what’s needed to teach you.
            We don’t collect your phone number, school or exact birthday — if you link WhatsApp, we keep only a protected reference, not the number.
          </p>
          <h3 className="mt-4 text-xs font-semibold uppercase tracking-wider text-ink-400">Consent on record</h3>
          <ul className="mt-2 space-y-1 text-sm text-ink-200">
            {consents.map((c) => (
              <li key={c.id}>
                {c.consentType === "guardian"
                  ? `Parent/guardian consent (${c.guardianName})`
                  : c.consentType === "terms"
                    ? "Terms of use"
                    : c.consentType === "whatsapp"
                      ? `WhatsApp ${c.granted ? "linked" : "unlinked"}`
                      : "Privacy notice"} ·{" "}
                <span className="text-ink-400">
                  {c.version}, {formatDate(c.createdAt)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 rounded-xl bg-night-800/70 p-3 text-sm text-ink-200">
            <p className="font-semibold text-white">Need help with something serious?</p>
            <p className="mt-1">
              If something worries you or you don&apos;t feel safe, talk to a parent, guardian, teacher or another adult you trust. You can also call{" "}
              <strong className="text-white">Childline Zimbabwe on 116</strong> (free).
            </p>
          </div>
          <form action={signOutAction} className="mt-4">
            <button className="focus-ring rounded-full border border-indigo-glow/30 px-4 py-2 text-sm text-ink-200 hover:bg-white/5">Sign out</button>
          </form>
        </Card>
      </div>
    </div>
  );
}
