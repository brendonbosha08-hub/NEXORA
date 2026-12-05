"use client";

import { Button } from "@/components/ui/button";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="surface mx-auto max-w-lg p-8 text-center" role="alert">
      <h1 className="text-xl font-bold text-white">That didn&apos;t load</h1>
      <p className="mt-2 text-sm text-ink-300">
        This can happen on a weak connection. Nothing was lost — any answer that was confirmed is saved on NEXORA&apos;s servers.
      </p>
      <Button onClick={reset} className="mt-5">
        Try again
      </Button>
    </div>
  );
}
