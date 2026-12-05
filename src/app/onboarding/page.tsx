import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { AuthShell } from "../(public)/auth-shell";
import { OnboardingForm } from "./onboarding-form";
import { PageSkeleton } from "@/components/ui/card";

export const metadata: Metadata = { title: "Welcome" };

export default function OnboardingPage() {
  return (
    <AuthShell title="Welcome to NEXORA!" subtitle="Let's personalise your learning journey. This takes about a minute.">
      <Suspense fallback={<PageSkeleton />}>
        <Gate />
      </Suspense>
    </AuthShell>
  );
}

async function Gate() {
  const user = await requireUser({ allowNotOnboarded: true });
  if (user.onboarded) redirect("/dashboard");
  return <OnboardingForm />;
}
