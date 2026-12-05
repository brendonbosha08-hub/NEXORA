import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/logo";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="px-5 py-5">
        <Link href="/" className="focus-ring inline-block rounded-lg">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 sm:items-center">
        <div className="surface surface-glow w-full max-w-md p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-white">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-300">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
      <div className="zim-ribbon h-1 w-full" aria-hidden />
    </div>
  );
}
