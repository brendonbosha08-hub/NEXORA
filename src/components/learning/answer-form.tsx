"use client";

import { useActionState, useState } from "react";
import { submitAnswerAction, type AnswerState } from "@/server/learning/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { InlineText } from "./rich-text";

type Option = { id: string; label: string; body: string };

export function AnswerForm({
  sessionId,
  questionId,
  type,
  options,
  unit,
}: {
  sessionId: string;
  questionId: string;
  type: "mcq" | "numeric";
  options: Option[];
  unit: string | null;
}) {
  const [state, action] = useActionState<AnswerState, FormData>(submitAnswerAction, undefined);
  // one id per question attempt: a retried or double-tapped submit is saved only once
  const [clientAnswerId] = useState(() => crypto.randomUUID());
  const [choice, setChoice] = useState<string>("");

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="sessionId" value={sessionId} />
      <input type="hidden" name="questionId" value={questionId} />
      <input type="hidden" name="clientAnswerId" value={clientAnswerId} />

      {type === "mcq" ? (
        <fieldset>
          <legend className="sr-only">Choose one answer</legend>
          <div className="grid gap-3">
            {options.map((o) => (
              <label
                key={o.id}
                className={`flex min-h-14 cursor-pointer items-center gap-4 rounded-2xl border p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-cyan-glow ${
                  choice === o.id ? "border-cyan-glow bg-cyan-glow/10" : "border-indigo-glow/20 bg-night-800/60 hover:border-indigo-glow/50"
                }`}
              >
                <input type="radio" name="optionId" value={o.id} className="sr-only" onChange={() => setChoice(o.id)} required />
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    choice === o.id ? "bg-cyan-glow text-night-950" : "bg-night-600 text-ink-200"
                  }`}
                >
                  {o.label}
                </span>
                <span className="text-[15px] text-ink-100">
                  <InlineText text={o.body} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <div>
          <label htmlFor="value" className="mb-2 block text-sm font-semibold text-ink-200">
            Your answer{unit ? ` (in ${unit})` : ""}
          </label>
          <div className="flex items-center gap-3">
            <input
              id="value"
              name="value"
              inputMode="decimal"
              autoComplete="off"
              required
              maxLength={40}
              placeholder="e.g. 2.5"
              className="focus-ring h-14 w-full max-w-xs rounded-2xl border border-indigo-glow/30 bg-night-800 px-4 text-lg text-white placeholder:text-ink-400"
            />
            {unit && <span className="text-lg font-semibold text-ink-300">{unit}</span>}
          </div>
        </div>
      )}

      {state?.message && (
        <p role="alert" className="rounded-xl bg-warn/10 px-4 py-3 text-sm text-warn">
          {state.message}
        </p>
      )}
      <SubmitButton size="lg" pendingText="Checking…" className="w-full sm:w-auto">
        Check my answer
      </SubmitButton>
    </form>
  );
}
