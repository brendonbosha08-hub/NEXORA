"use client";

import { useEffect, useState } from "react";

/** Device cache for study notes. Holds curriculum pages only — never a learner's own pages. */
export const SAVED_CACHE = "nexora-saved-notes";

export function SaveOfflineButton({ path, title }: { path: string; title: string }) {
  const [state, setState] = useState<"unknown" | "saved" | "not_saved" | "saving" | "unsupported" | "error">("unknown");

  useEffect(() => {
    // caches.open rejects where Cache Storage is missing, so every state change is asynchronous
    Promise.resolve()
      .then(() => caches.open(SAVED_CACHE))
      .then((c) => c.match(path))
      .then((hit) => setState(hit ? "saved" : "not_saved"))
      .catch(() => setState("unsupported"));
  }, [path]);

  async function save() {
    setState("saving");
    try {
      const c = await caches.open(SAVED_CACHE);
      const res = await fetch(path, { credentials: "same-origin" });
      if (!res.ok) throw new Error(String(res.status));
      // remember the title for the saved-lessons list
      const headers = new Headers(res.headers);
      headers.set("x-nexora-title", encodeURIComponent(title));
      headers.set("x-nexora-saved-at", new Date().toISOString());
      await c.put(path, new Response(await res.blob(), { status: 200, headers }));
      setState("saved");
    } catch {
      setState("error");
    }
  }

  async function remove() {
    const c = await caches.open(SAVED_CACHE);
    await c.delete(path);
    setState("not_saved");
  }

  if (state === "unsupported") return <p className="text-xs text-ink-400">This browser can&apos;t save pages for offline reading.</p>;
  if (state === "saved")
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-ok/10 px-3 py-1.5 text-sm font-semibold text-ok">✓ Saved for offline</span>
        <button type="button" onClick={remove} className="focus-ring rounded-lg px-2 py-1 text-xs text-ink-400 hover:text-white">
          Remove
        </button>
      </div>
    );
  return (
    <div>
      <button
        type="button"
        onClick={save}
        disabled={state === "saving" || state === "unknown"}
        className="focus-ring inline-flex items-center gap-2 rounded-full bg-gold-400 px-4 py-2 text-sm font-bold text-night-950 hover:bg-gold-500 disabled:opacity-60"
      >
        {state === "saving" ? "Saving…" : "⬇ Save for offline"}
      </button>
      {state === "error" && <p className="mt-2 text-xs text-bad">Couldn&apos;t save — check your connection and try again.</p>}
    </div>
  );
}

/** Lists the notes saved on this device (works offline). */
export function SavedLessonsList({ empty }: { empty: string }) {
  const [items, setItems] = useState<{ path: string; title: string; savedAt: string | null }[] | null>(null);

  async function load() {
    if (!("caches" in window)) return setItems([]);
    const c = await caches.open(SAVED_CACHE);
    const keys = await c.keys();
    const rows = await Promise.all(
      keys.map(async (k) => {
        const r = await c.match(k);
        const path = new URL(k.url).pathname;
        return { path, title: decodeURIComponent(r?.headers.get("x-nexora-title") ?? path), savedAt: r?.headers.get("x-nexora-saved-at") ?? null };
      }),
    );
    setItems(rows);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the device cache once on mount
    load();
  }, []);

  if (items === null) return null;
  if (!items.length) return <p className="text-sm text-ink-300">{empty}</p>;
  return (
    <ul className="space-y-2">
      {items.map((i) => (
        <li key={i.path} className="flex items-center justify-between gap-3 rounded-xl bg-night-800/70 px-3 py-2 text-sm">
          {/* a plain link: a full page load is what the offline cache can answer */}
          <a href={i.path} className="focus-ring rounded font-semibold text-white hover:text-cyan-glow">
            {i.title}
          </a>
          <button
            type="button"
            onClick={async () => {
              await (await caches.open(SAVED_CACHE)).delete(i.path);
              load();
            }}
            className="focus-ring rounded-lg px-2 py-1 text-xs text-ink-400 hover:text-white"
          >
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}
