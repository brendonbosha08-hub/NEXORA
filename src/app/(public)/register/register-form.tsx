"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { registerAction } from "@/server/auth/actions";
import { Field, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

export function RegisterForm() {
  const [state, action] = useActionState(registerAction, undefined);
  const [age, setAge] = useState("");
  const val = state?.values ?? {};
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label="First name" name="displayName" autoComplete="given-name" required maxLength={40} error={fe.displayName} defaultValue={val.displayName} />
      <Field
        label="Username"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        required
        maxLength={24}
        hint="3–24 letters, numbers or underscores. You'll use it to sign in."
        error={fe.username}
        defaultValue={val.username}
      />
      <Field label="Password" name="password" type="password" autoComplete="new-password" required minLength={8} hint="At least 8 characters." error={fe.password} />
      <Select
        label="Age group"
        name="ageBand"
        required
        value={age}
        onChange={(e) => setAge(e.target.value)}
        options={[["", "Choose…"], ["13-15", "13–15"], ["16-17", "16–17"], ["18+", "18 or older"]]}
        error={fe.ageBand}
      />
      {age === "13-15" && (
        <div className="space-y-3 rounded-xl border border-gold-500/30 bg-gold-500/5 p-4">
          <p className="text-sm text-ink-200">Because you’re under 16, a parent or guardian needs to agree to you using NEXORA.</p>
          <Field label="Parent or guardian's name" name="guardianName" maxLength={80} error={fe.guardianName} defaultValue={val.guardianName} />
          <label className="flex items-start gap-3 text-sm text-ink-200">
            <input type="checkbox" name="guardianConsent" className="mt-1 h-5 w-5 accent-[#2fd6f5]" />
            My parent or guardian has read the privacy notice and agrees.
          </label>
          {fe.guardianConsent && <p className="text-sm text-bad">{fe.guardianConsent}</p>}
        </div>
      )}
      <label className="flex items-start gap-3 text-sm text-ink-200">
        <input type="checkbox" name="acceptTerms" className="mt-1 h-5 w-5 accent-[#2fd6f5]" />
        <span>
          I agree to the terms and the{" "}
          <Link href="/privacy" target="_blank" className="text-cyan-glow underline">
            privacy notice
          </Link>
          .
        </span>
      </label>
      {fe.acceptTerms && <p className="text-sm text-bad">{fe.acceptTerms}</p>}
      {state?.error && (
        <p role="alert" className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">
          {state.error}
        </p>
      )}
      <SubmitButton size="lg" className="w-full" pendingText="Creating your account…">
        Create account
      </SubmitButton>
      <p className="text-center text-sm text-ink-300">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-semibold text-cyan-glow">
          Sign in
        </Link>
      </p>
    </form>
  );
}
