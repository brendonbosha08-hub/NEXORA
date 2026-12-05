"use client";

import { useActionState, useEffect, useRef, useState } from "react";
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
  const [clientAnswerId, setClientAnswerId] = useState(() => crypto.randomUUID());
  const [choice, setChoice] = useState<string>("");
  const [value, setValue] = useState("");
  const [waiting, setWaiting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const draftKey = `nexora-unsent:${sessionId}:${questionId}`;

  // an answer typed while offline is kept on this phone (only until it is sent) and sent when the
  // connection returns; the same client answer id means it can never be counted twice
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const d = JSON.parse(raw) as { clientAnswerId: string; optionId?: string; value?: string };
      /* eslint-disable react-hooks/set-state-in-effect -- restoring a saved draft once on mount */
      setClientAnswerId(d.clientAnswerId);
      if (d.optionId) setChoice(d.optionId);
      if (d.value) setValue(d.value);
      setWaiting(true);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      localStorage.removeItem(draftKey);
    }
  }, [draftKey]);

  useEffect(() => {
    if (!waiting) return;
    const send = () => {
      setWaiting(false);
      formRef.current?.requestSubmit();
    };
    if (navigator.onLine) {
      send();
      return;
    }
    window.addEventListener("online", send, { once: true });
    return () => window.removeEventListener("online", send);
  }, [waiting]);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (navigator.onLine) {
      localStorage.removeItem(draftKey);
      return; // let the server action run
    }
    e.preventDefault();
    localStorage.setItem(draftKey, JSON.stringify({ clientAnswerId, optionId: choice || undefined, value: value || undefined }));
    setWaiting(true);
  }

  return (
    <form ref={formRef} action={action} onSubmit={onSubmit} className="space-y-4">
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
                <input type="radio" name="optionId" value={o.id} className="sr-only" checked={choice === o.id} onChange={() => setChoice(o.id)} required />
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
              value={value}
              onChange={(e) => setValue(e.target.value)}
              maxLength={40}
              placeholder="e.g. 2.5"
              className="focus-ring h-14 w-full max-w-xs rounded-2xl border border-indigo-glow/30 bg-night-800 px-4 text-lg text-white placeholder:text-ink-400"
            />
            {unit && <span className="text-lg font-semibold text-ink-300">{unit}</span>}
          </div>
        </div>
      )}

      {waiting && (
        <p role="status" className="rounded-xl bg-cyan-glow/10 px-4 py-3 text-sm text-ink-100">
          📶 You&apos;re offline. Your answer is kept on this phone and will be checked as soon as you&apos;re back online.
        </p>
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
