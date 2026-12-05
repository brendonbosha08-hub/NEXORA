"use client";

import { useActionState } from "react";
import { updateSettingsAction } from "@/server/auth/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { Field, Select } from "@/components/ui/field";

export function SettingsForm({ displayName, form, language }: { displayName: string; form: number | null; language: string }) {
  const [state, action] = useActionState(updateSettingsAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Field label="First name" name="displayName" defaultValue={displayName} error={state?.fieldErrors?.displayName} required maxLength={40} />
      <Select label="Form" name="form" defaultValue={String(form ?? 3)} options={[["3", "Form 3"], ["4", "Form 4"]]} />
      <Select
        label="Preferred language"
        name="preferredLanguage"
        defaultValue={language}
        options={[["en", "English"], ["sn", "Shona"], ["nd", "Ndebele"]]}
        hint="Lessons are in English for now. Shona and Ndebele explanations will be added topic by topic after review."
      />
      <div className="flex items-center gap-3">
        <SubmitButton>Save changes</SubmitButton>
        {state?.saved && <p role="status" className="text-sm text-ok">Saved.</p>}
      </div>
    </form>
  );
}
