"use client";

import { useSyncExternalStore } from "react";
import { WifiOffIcon } from "@/components/ui/icons";

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <div role="status" className="flex items-center gap-2 bg-warn/15 px-4 py-2 text-sm text-warn">
      <WifiOffIcon className="h-4 w-4 shrink-0" />
      You’re offline. Saved pages still open, but answers and new lessons need a connection.
    </div>
  );
}
