"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Re-fetches the server-rendered page every few seconds while it is visible (teacher live view). */
export function LiveRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [on, seconds, router]);
  return (
    <button
      type="button"
      onClick={() => setOn((v) => !v)}
      className="focus-ring inline-flex items-center gap-2 rounded-full border border-indigo-glow/30 px-3 py-1 text-xs font-semibold text-ink-200 hover:bg-white/5"
      aria-pressed={on}
    >
      <span className={`h-2 w-2 rounded-full ${on ? "animate-pulse bg-ok" : "bg-ink-400"}`} aria-hidden />
      {on ? `Live · updates every ${seconds}s` : "Live updates paused"}
    </button>
  );
}
