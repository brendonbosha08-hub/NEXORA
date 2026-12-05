"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction } from "@/server/auth/actions";
import { Field } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

export function SignInForm() {
  const [state, action] = useActionState(signInAction, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field label="Username" name="username" autoComplete="username" autoCapitalize="none" required error={fe.username} defaultValue={state?.values?.username} />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required error={fe.password} />
      {state?.error && (
        <p role="alert" className="rounded-xl bg-bad/10 px-4 py-3 text-sm text-bad">
          {state.error}
        </p>
      )}
      <SubmitButton size="lg" className="w-full" pendingText="Signing in…">
        Sign in
      </SubmitButton>
      <p className="text-center text-sm text-ink-300">
        New to NEXORA?{" "}
        <Link href="/register" className="font-semibold text-cyan-glow">
          Create an account
        </Link>
      </p>
    </form>
  );
}
