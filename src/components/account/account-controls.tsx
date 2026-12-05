"use client";

import { useActionState, useState } from "react";
import { changePasswordAction, deleteAccountAction, reportQuestionAction, type AccountState } from "@/server/account/actions";
import { SubmitButton } from "@/components/ui/submit-button";

const input =
  "focus-ring mt-1 w-full rounded-xl border border-indigo-glow/30 bg-night-800 px-3 py-2 text-white placeholder:text-ink-400";

function Result({ state }: { state: AccountState }) {
  if (state?.error)
    return (
      <p role="alert" className="mt-2 text-sm text-bad">
        {state.error}
      </p>
    );
  if (state?.ok)
    return (
      <p role="status" className="mt-2 text-sm text-ok">
        {state.ok}
      </p>
    );
  return null;
}

export function ChangePasswordForm() {
  const [state, action] = useActionState<AccountState, FormData>(changePasswordAction, undefined);
  return (
    <form action={action} className="space-y-2">
      <label className="block text-sm text-ink-100">
        Current password
        <input name="current" type="password" autoComplete="current-password" required className={input} />
      </label>
      <label className="block text-sm text-ink-100">
        New password (8+ characters)
        <input name="next" type="password" autoComplete="new-password" minLength={8} required className={input} />
      </label>
      <label className="block text-sm text-ink-100">
        New password again
        <input name="confirm" type="password" autoComplete="new-password" minLength={8} required className={input} />
      </label>
      <SubmitButton size="sm" pendingText="Changing…">
        Change password
      </SubmitButton>
      <Result state={state} />
    </form>
  );
}

export function DeleteAccountForm({ needsPassword }: { needsPassword: boolean }) {
  const [state, action] = useActionState<AccountState, FormData>(deleteAccountAction, undefined);
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="focus-ring rounded-full border border-bad/40 px-4 py-2 text-sm text-bad hover:bg-bad/10">
        Delete my account…
      </button>
    );
  return (
    <form action={action} className="space-y-2 rounded-xl border border-bad/40 bg-bad/5 p-3">
      <p className="text-sm text-ink-100">
        This permanently deletes your account, answers, Mastery Passport and WhatsApp link. It can&apos;t be undone. Download your data first if you
        want a copy.
      </p>
      {needsPassword && (
        <label className="block text-sm text-ink-100">
          Your password
          <input name="password" type="password" autoComplete="current-password" required className={input} />
        </label>
      )}
      <label className="block text-sm text-ink-100">
        Type <strong>DELETE</strong> to confirm
        <input name="confirmDelete" required autoComplete="off" className={input} />
      </label>
      <div className="flex gap-2">
        <SubmitButton size="sm" pendingText="Deleting…">
          Delete permanently
        </SubmitButton>
        <button type="button" onClick={() => setOpen(false)} className="focus-ring rounded-full px-4 py-2 text-sm text-ink-300 hover:text-white">
          Cancel
        </button>
      </div>
      <Result state={state} />
    </form>
  );
}

export function ReportQuestion({ answerId, reasons }: { answerId: string; reasons: Record<string, string> }) {
  const [state, action] = useActionState<AccountState, FormData>(reportQuestionAction, undefined);
  if (state?.ok) return <Result state={state} />;
  return (
    <details className="group mt-3 text-sm">
      <summary className="focus-ring inline-block cursor-pointer list-none rounded-lg text-xs text-ink-400 hover:text-white">
        ⚑ Report a problem with this question
      </summary>
      <form action={action} className="mt-2 space-y-2 rounded-xl bg-night-800/70 p-3">
        <input type="hidden" name="answerId" value={answerId} />
        <fieldset className="space-y-1">
          <legend className="text-ink-100">What looks wrong?</legend>
          {Object.entries(reasons).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 text-ink-200">
              <input type="radio" name="reason" value={k} required /> {label}
            </label>
          ))}
        </fieldset>
        <label className="block text-ink-100">
          Anything else? (optional — please don&apos;t include personal details)
          <textarea name="note" maxLength={500} rows={2} className={input} />
        </label>
        <SubmitButton size="sm" pendingText="Sending…">
          Send report
        </SubmitButton>
        <Result state={state} />
      </form>
    </details>
  );
}
