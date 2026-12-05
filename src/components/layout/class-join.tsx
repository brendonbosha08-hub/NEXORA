"use client";

import { useActionState } from "react";
import { joinClassAction, type JoinState } from "@/server/classes/actions";
import { SubmitButton } from "@/components/ui/submit-button";

export function ClassJoinForm() {
  const [state, action] = useActionState<JoinState, FormData>(joinClassAction, undefined);
  return (
    <form action={action} className="mt-3">
      <label htmlFor="class-code" className="text-sm font-semibold text-ink-100">
        Class code
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id="class-code"
          name="code"
          required
          maxLength={10}
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="e.g. DEMO4B"
          aria-invalid={!!state?.error}
          aria-describedby={state?.error ? "class-code-error" : undefined}
          className="focus-ring w-full rounded-xl border border-indigo-glow/30 bg-night-800 px-3 py-2 font-mono uppercase text-white placeholder:text-ink-400"
        />
        <SubmitButton size="sm" pendingText="Joining…">
          Join
        </SubmitButton>
      </div>
      {state?.error && (
        <p id="class-code-error" role="alert" className="mt-2 text-sm text-bad">
          {state.error}
        </p>
      )}
      {state?.joined && (
        <p role="status" className="mt-2 text-sm text-ok">
          You joined {state.joined}.
        </p>
      )}
    </form>
  );
}
