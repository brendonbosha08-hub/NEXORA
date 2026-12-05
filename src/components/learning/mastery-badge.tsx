import type { MasteryState } from "@/server/learning/mastery";

export const MASTERY_LABEL: Record<MasteryState, string> = {
  not_started: "Not started",
  diagnosing: "Diagnosing",
  learning: "Learning",
  practising: "Practising",
  provisional: "Provisional mastery",
  verified: "Verified mastery",
  revision_due: "Revision due",
};

const STYLE: Record<MasteryState, string> = {
  not_started: "bg-night-600/60 text-ink-300 border-night-500",
  diagnosing: "bg-indigo-glow/15 text-[#b9b8ff] border-indigo-glow/40",
  learning: "bg-indigo-glow/15 text-[#b9b8ff] border-indigo-glow/40",
  practising: "bg-cyan-glow/10 text-cyan-glow border-cyan-glow/40",
  provisional: "bg-gold-500/10 text-gold-400 border-gold-500/40",
  verified: "bg-ok/10 text-ok border-ok/40",
  revision_due: "bg-warn/10 text-warn border-warn/40",
};

export function MasteryBadge({ state, className = "" }: { state: MasteryState; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STYLE[state]} ${className}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {MASTERY_LABEL[state]}
    </span>
  );
}

export const MASTERY_ORDER: MasteryState[] = [
  "not_started",
  "diagnosing",
  "learning",
  "practising",
  "provisional",
  "verified",
  "revision_due",
];
