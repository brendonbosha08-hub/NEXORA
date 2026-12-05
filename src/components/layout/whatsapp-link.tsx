"use client";

import { useActionState } from "react";
import { createLinkCodeAction, unlinkWhatsAppAction } from "@/server/channels/actions";
import { SubmitButton } from "@/components/ui/submit-button";

export function WhatsAppLink({
  linked,
  number,
  minor,
  preview = false,
}: {
  linked: { linkedAt: string; lastInboundAt: string | null } | null;
  number: string | null;
  minor: boolean;
  /** WhatsApp is not switched on: show the controls, disabled, so learners see what is coming */
  preview?: boolean;
}) {
  const [state, action] = useActionState(createLinkCodeAction, undefined);

  if (linked)
    return (
      <div className="mt-3 space-y-3 text-sm">
        <p className="inline-flex items-center gap-2 rounded-full bg-ok/10 px-3 py-1 text-xs font-semibold text-ok">● WhatsApp linked</p>
        <p className="text-ink-300">
          Send <strong className="text-white">LEARN</strong> on WhatsApp to continue your lesson there. Answers from WhatsApp appear in your Mastery Passport.
        </p>
        <form action={unlinkWhatsAppAction}>
          <SubmitButton variant="secondary" size="sm" pendingText="Unlinking…">
            Unlink WhatsApp
          </SubmitButton>
        </form>
      </div>
    );

  if (state?.code) {
    const text = `LINK ${state.code}`;
    return (
      <div className="mt-3 space-y-3 text-sm">
        <p className="text-ink-300">Send this message to NEXORA on WhatsApp within 15 minutes:</p>
        <p className="rounded-xl border border-gold-500/40 bg-gold-500/10 px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.25em] text-gold-400" aria-live="polite">
          {text}
        </p>
        {number && (
          <a
            href={`https://wa.me/${number}?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring inline-flex rounded-full bg-ok px-4 py-2 text-sm font-semibold text-night-900 hover:opacity-90"
          >
            Open WhatsApp
          </a>
        )}
        <p className="text-xs text-ink-400">The code works once. Refresh this page after linking.</p>
      </div>
    );
  }

  return (
    <form action={action} className="mt-3 space-y-3 text-sm">
      <fieldset disabled={preview} className={preview ? "space-y-3 opacity-60" : "space-y-3"}>
      <label className="flex items-start gap-2 text-ink-300">
        <input type="checkbox" name="consent" className="mt-1 accent-[#f5b31a]" required />
        <span>
          I want to use NEXORA on WhatsApp. I understand my messages to NEXORA are delivered through WhatsApp (Meta) under its own terms, and that NEXORA stores
          only a protected reference to my WhatsApp account, not my phone number.
          {minor && " My parent or guardian knows I am using NEXORA on WhatsApp."}
        </span>
      </label>
      {state?.error && (
        <p role="alert" className="text-sm text-bad">
          {state.error}
        </p>
      )}
      <SubmitButton size="sm" pendingText="Creating code…" disabled={preview}>
        Get a link code
      </SubmitButton>
      </fieldset>
      {preview && <p className="text-xs text-ink-400">This button will work once NEXORA’s WhatsApp number is live.</p>}
    </form>
  );
}
