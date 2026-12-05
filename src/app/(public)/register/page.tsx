import type { Metadata } from "next";
import { AuthShell } from "../auth-shell";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <AuthShell title="Create your learner account" subtitle="Only what's needed to personalise your learning — no phone number or email required.">
      <RegisterForm />
    </AuthShell>
  );
}
