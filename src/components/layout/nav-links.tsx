"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { BookIcon, ChartIcon, GearIcon, HomeIcon, RepeatIcon, UserIcon } from "@/components/ui/icons";

export const NAV = [
  { href: "/dashboard", label: "Dashboard", short: "Home", icon: HomeIcon, mobile: true },
  { href: "/subjects", label: "Subjects", short: "Learn", icon: BookIcon, mobile: true },
  { href: "/progress", label: "Progress", short: "Progress", icon: ChartIcon, mobile: true },
  { href: "/revision", label: "Revision centre", short: "Revise", icon: RepeatIcon, mobile: true },
  { href: "/profile", label: "Learning profile", short: "Profile", icon: UserIcon, mobile: true },
  { href: "/settings", label: "Settings", short: "Settings", icon: GearIcon, mobile: false },
];

type IsActive = (href: string) => boolean;
const none: IsActive = () => false;

function useActive(): IsActive {
  const path = usePathname();
  return (href: string) => path === href || path.startsWith(href + "/") || (href === "/subjects" && path.startsWith("/learn"));
}

/* The pathname is request data, so the active-state version streams in behind Suspense;
   the fallback is the same nav without highlighting (static shell). */
export function SidebarNav() {
  return (
    <Suspense fallback={<Sidebar isActive={none} />}>
      <SidebarLive />
    </Suspense>
  );
}
function SidebarLive() {
  return <Sidebar isActive={useActive()} />;
}

function Sidebar({ isActive }: { isActive: IsActive }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`focus-ring flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors ${
              active ? "bg-gradient-to-r from-indigo-glow/25 to-cyan-glow/10 text-white" : "text-ink-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon className={`h-5 w-5 ${active ? "text-cyan-glow" : ""}`} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  return (
    <Suspense fallback={<Bottom isActive={none} />}>
      <BottomLive />
    </Suspense>
  );
}
function BottomLive() {
  return <Bottom isActive={useActive()} />;
}

function Bottom({ isActive }: { isActive: IsActive }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-indigo-glow/20 bg-night-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {NAV.filter((n) => n.mobile).map(({ href, short, icon: Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`focus-ring flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? "text-cyan-glow" : "text-ink-400"}`}
              >
                <Icon className="h-6 w-6" />
                {short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
