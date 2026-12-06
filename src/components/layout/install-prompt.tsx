"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "nexora-install-dismissed";
const DISMISS_DAYS = 14;

/**
 * "Install NEXORA" card. Android/desktop Chrome: uses the browser's own install prompt
 * (beforeinstallprompt). iPhone Safari has no prompt, so it shows the Add to Home Screen steps.
 * Hidden once installed, and for two weeks after "Not now".
 */
export function InstallPrompt({ compact = false }: { compact?: boolean }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone === true;
    const dismissed =
      Number(localStorage.getItem(DISMISS_KEY) ?? 0) >
      Date.now() - DISMISS_DAYS * 86_400_000;
    if (standalone || dismissed) return;
    const iosSafari =
      /iphone|ipad|ipod/i.test(navigator.userAgent) &&
      !/crios|fxios/i.test(navigator.userAgent);
    /* eslint-disable react-hooks/set-state-in-effect -- reads the device once on mount */
    if (iosSafari) {
      setIos(true);
      setHidden(false);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setHidden(false);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (hidden) return null;

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === "accepted") setHidden(true);
  }
  function notNow() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setHidden(true);
  }

  return (
    <div
      role="region"
      aria-label="Install NEXORA"
      className={`rounded-2xl border border-cyan-glow/30 bg-cyan-glow/10 ${compact ? "px-3 py-2" : "p-4"} text-sm sm:flex sm:items-center sm:gap-4`}
    >
      <div className="flex min-w-0 flex-1 gap-3">
        <span aria-hidden className="text-xl">
          📲
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">
            Install NEXORA on this phone
          </p>
          <p className="text-ink-300">
            {ios ? (
              <>
                Tap <strong className="text-white">Share</strong> then{" "}
                <strong className="text-white">Add to Home Screen</strong>. It
                opens like an app and your saved notes work offline.
              </>
            ) : (
              "Opens like an app from your home screen, loads faster, and your saved notes work offline."
            )}
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2 pl-9 sm:mt-0 sm:pl-0">
        {!ios && (
          <button
            type="button"
            onClick={install}
            className="focus-ring rounded-full bg-gold-500 px-4 py-2 font-semibold text-night-950 hover:bg-gold-400"
          >
            Install
          </button>
        )}
        <button
          type="button"
          onClick={notNow}
          className="focus-ring rounded-full px-3 py-2 text-ink-300 hover:text-white"
        >
          Not now
        </button>
      </div>
    </div>
  );
}
