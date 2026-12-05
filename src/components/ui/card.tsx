import type { ReactNode } from "react";

export function Card({ children, className = "", glow = false }: { children: ReactNode; className?: string; glow?: boolean }) {
  return <div className={`surface p-5 sm:p-6 ${glow ? "surface-glow" : ""} ${className}`}>{children}</div>;
}

export function SectionTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-6">
      {eyebrow && <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-gold-400">{eyebrow}</p>}
      <h1 className="text-2xl font-extrabold text-white sm:text-3xl">{title}</h1>
      {children && <p className="mt-2 max-w-2xl text-ink-300">{children}</p>}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="surface flex flex-col items-center gap-3 px-6 py-10 text-center">
      <div className="h-12 w-12 rounded-full bg-gradient-to-br from-indigo-glow/40 to-cyan-glow/30" aria-hidden />
      <h2 className="text-lg font-bold text-white">{title}</h2>
      {children && <p className="max-w-md text-sm text-ink-300">{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-night-700/60 ${className}`} aria-hidden />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </div>
  );
}
