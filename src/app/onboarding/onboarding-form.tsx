"use client";

import { useActionState } from "react";
import { onboardingAction } from "@/server/auth/actions";
import { SubmitButton } from "@/components/ui/submit-button";

const GOALS = ["Pass my O-Level exams", "Understand Physics better", "Improve in Mathematics", "Catch up on missed topics", "Revise for tests"];

function Pills({ name, options, defaultValue, multiple = false }: { name: string; options: [string, string][]; defaultValue?: string; multiple?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, l]) => (
        <label key={v} className="cursor-pointer">
          <input type={multiple ? "checkbox" : "radio"} name={name} value={v} defaultChecked={v === defaultValue} className="peer sr-only" />
          <span className="inline-flex min-h-11 items-center rounded-full border border-indigo-glow/30 px-4 text-sm text-ink-200 peer-checked:border-cyan-glow peer-checked:bg-cyan-glow/15 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-cyan-glow">
            {l}
          </span>
        </label>
      ))}
    </div>
  );
}

function Confidence({ name, label }: { name: string; label: string }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-ink-200">{label}</legend>
      <Pills name={name} defaultValue="3" options={[["1", "1 · Not yet"], ["2", "2"], ["3", "3 · OK"], ["4", "4"], ["5", "5 · Very"]]} />
    </fieldset>
  );
}

export function OnboardingForm() {
  const [state, action] = useActionState(onboardingAction, undefined);
  return (
    <form action={action} className="space-y-7">
      <fieldset>
        <legend className="mb-2 font-semibold text-white">1. Your level</legend>
        <p className="mb-2 text-sm text-ink-300">ZIMSEC O-Level</p>
        <Pills name="form" defaultValue="3" options={[["3", "Form 3"], ["4", "Form 4"]]} />
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-semibold text-white">2. Preferred language</legend>
        <Pills name="preferredLanguage" defaultValue="en" options={[["en", "English"], ["sn", "Shona"], ["nd", "Ndebele"]]} />
        <p className="mt-2 text-xs text-ink-400">Lessons start in English. Shona and Ndebele explanations are added topic by topic after review.</p>
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-semibold text-white">3. Your goals</legend>
        <Pills name="goals" multiple options={GOALS.map((g) => [g, g])} />
      </fieldset>
      <div className="space-y-4">
        <p className="font-semibold text-white">4. How confident do you feel?</p>
        <Confidence name="confidencePhysics" label="Physics" />
        <Confidence name="confidenceMathematics" label="Mathematics" />
      </div>
      <fieldset>
        <legend className="mb-2 font-semibold text-white">5. How do you like to learn?</legend>
        <Pills
          name="studyPreference"
          defaultValue="examples_first"
          options={[["examples_first", "Show me examples"], ["explanation_first", "Explain first"], ["practice_first", "Let me try first"]]}
        />
      </fieldset>
      {(state?.error || state?.fieldErrors) && (
        <p role="alert" className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">
          {state.error ?? "Please check your choices and try again."}
        </p>
      )}
      <SubmitButton size="lg" className="w-full" pendingText="Saving…">
        Continue to my dashboard
      </SubmitButton>
    </form>
  );
}
