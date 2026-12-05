import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { BottomNav, SidebarNav } from "@/components/layout/nav-links";
import { OfflineBanner } from "@/components/layout/offline-banner";
import { getCurrentUser } from "@/server/auth/session";
import { signOutAction } from "@/server/auth/actions";

async function UserChip() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-indigo-glow to-cyan-glow text-sm font-bold text-night-950">
        {user.displayName.slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-white">{user.displayName}</span>
        <span className="block text-xs text-ink-400">ZIMSEC O-Level{user.form ? ` · Form ${user.form}` : ""}</span>
      </span>
      <form action={signOutAction}>
        <button className="focus-ring rounded-lg px-2 py-1 text-xs text-ink-400 hover:text-white">Sign out</button>
      </form>
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-indigo-glow/15 bg-night-900/70 p-5 lg:flex">
        <Link href="/dashboard" className="focus-ring mb-8 rounded-lg">
          <Logo />
        </Link>
        <SidebarNav />
        <div className="mt-auto border-t border-indigo-glow/15 pt-4">
          <Suspense fallback={<div className="h-9" />}>
            <UserChip />
          </Suspense>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-indigo-glow/15 px-4 py-3 lg:hidden">
          <Link href="/dashboard" className="focus-ring rounded-lg">
            <Logo tagline={false} />
          </Link>
          <Link href="/settings" className="focus-ring rounded-lg px-2 py-1 text-sm text-ink-300">
            Settings
          </Link>
        </header>
        <OfflineBanner />
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12">
          {children}
        </main>
        <div className="zim-ribbon h-1 w-full opacity-70" aria-hidden />
      </div>
      <BottomNav />
    </div>
  );
}
