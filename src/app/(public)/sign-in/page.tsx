import type { Metadata } from "next";
import { AuthShell } from "../auth-shell";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <AuthShell title="Welcome back" subtitle="Pick up exactly where you left off.">
      <SignInForm />
    </AuthShell>
  );
}
