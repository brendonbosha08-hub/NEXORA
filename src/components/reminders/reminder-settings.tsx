"use client";

import { useEffect, useState, useTransition } from "react";
import { disableRemindersAction, enableRemindersAction, testReminderAction } from "@/server/reminders/actions";

function keyBytes(base64url: string) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type Support = "checking" | "ok" | "ios_install" | "unsupported" | "blocked";

/** Opt-in study reminders: at most one browser notification a day, only if the learner hasn't studied yet. */
export function ReminderSettings({ enabled, publicKey }: { enabled: boolean; publicKey: string | null }) {
  const [support, setSupport] = useState<Support>("checking");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const next: Support =
      !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)
        ? ios && !standalone
          ? "ios_install"
          : "unsupported"
        : Notification.permission === "denied"
          ? "blocked"
          : "ok";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser capabilities once on mount
    setSupport(next);
  }, []);

  function turnOn() {
    setMsg(null);
    start(async () => {
      try {
        if (!publicKey) throw new Error("Reminders aren't available right now.");
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setSupport(permission === "denied" ? "blocked" : "ok");
          setMsg({ ok: false, text: "Notifications weren't allowed, so reminders stay off." });
          return;
        }
        const reg = await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
        const r = await enableRemindersAction(sub.toJSON());
        setMsg(r.ok ? { ok: true, text: "Reminders are on." } : { ok: false, text: r.error ?? "Something went wrong." });
      } catch (e) {
        setMsg({ ok: false, text: e instanceof Error && e.message.startsWith("Reminders") ? e.message : "This browser couldn't turn on notifications." });
      }
    });
  }

  function turnOff() {
    setMsg(null);
    start(async () => {
      const reg = await navigator.serviceWorker?.getRegistration();
      await (await reg?.pushManager.getSubscription())?.unsubscribe().catch(() => false);
      await disableRemindersAction();
      setMsg({ ok: true, text: "Reminders are off." });
    });
  }

  function test() {
    setMsg(null);
    start(async () => {
      const r = await testReminderAction();
      setMsg(r.ok ? { ok: true, text: "Test sent — it should pop up in a few seconds." } : { ok: false, text: r.error ?? "Couldn't send." });
    });
  }

  if (!publicKey) return <p className="mt-3 text-sm text-ink-400">Reminders aren&apos;t available right now.</p>;

  return (
    <div className="mt-3 space-y-3 text-sm">
      {support === "ios_install" && (
        <p className="rounded-xl bg-night-800/70 p-3 text-ink-200">
          On iPhone, first add NEXORA to your Home Screen (Share → <strong>Add to Home Screen</strong>), open it from there, then turn reminders on.
        </p>
      )}
      {support === "unsupported" && <p className="text-ink-300">This browser can&apos;t show notifications. Try Chrome on Android, or install NEXORA.</p>}
      {support === "blocked" && (
        <p className="text-ink-300">Notifications are blocked for NEXORA in your browser settings. Allow them there, then come back.</p>
      )}
      {enabled ? (
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-ok/15 px-3 py-2 font-semibold text-ok">✓ Reminders on</span>
          <button type="button" onClick={test} disabled={pending} className="focus-ring rounded-full border border-indigo-glow/30 px-4 py-2 text-ink-100 hover:bg-white/5 disabled:opacity-60">
            Send a test
          </button>
          <button type="button" onClick={turnOff} disabled={pending} className="focus-ring rounded-full px-4 py-2 text-ink-300 hover:text-white disabled:opacity-60">
            Turn off
          </button>
        </div>
      ) : (
        support === "ok" && (
          <button
            type="button"
            onClick={turnOn}
            disabled={pending}
            className="focus-ring rounded-full bg-gold-500 px-4 py-2 font-semibold text-night-950 hover:bg-gold-400 disabled:opacity-60"
          >
            {pending ? "Turning on…" : "Turn on reminders"}
          </button>
        )
      )}
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-ok" : "text-bad"}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
