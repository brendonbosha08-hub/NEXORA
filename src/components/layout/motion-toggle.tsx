"use client";

import { useSyncExternalStore } from "react";

const KEY = "nexora-motion";
function read() {
  return document.documentElement.dataset.motion === "reduced";
}
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  return () => obs.disconnect();
}

/** Device display preference only (not learner data), so it lives on the device. */
export function MotionToggle() {
  const reduced = useSyncExternalStore(subscribe, read, () => false);
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span>
        <span className="block text-sm font-semibold text-white">Reduce motion</span>
        <span className="block text-xs text-ink-400">Turns off animations on this device.</span>
      </span>
      <input
        type="checkbox"
        className="h-6 w-11 cursor-pointer appearance-none rounded-full bg-night-600 transition before:block before:h-5 before:w-5 before:translate-x-0.5 before:rounded-full before:bg-white before:transition checked:bg-cyan-glow checked:before:translate-x-5.5 focus-ring"
        checked={reduced}
        onChange={(e) => {
          const on = e.target.checked;
          document.documentElement.dataset.motion = on ? "reduced" : "";
          try {
            localStorage.setItem(KEY, on ? "reduced" : "");
          } catch {}
        }}
      />
    </label>
  );
}
