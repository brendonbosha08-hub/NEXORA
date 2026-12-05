import { useId } from "react";

export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  // unique gradient id: a duplicate id inside a hidden copy (e.g. the desktop sidebar) breaks the fill
  const id = `nx-g-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#6d6bff" />
          <stop offset="1" stopColor="#2fd6f5" />
        </linearGradient>
      </defs>
      <path d="M8 40V9l20 20V9h8v31L16 20v20z" fill={`url(#${id})`} />
      <path d="M40 4l1.6 4.4L46 10l-4.4 1.6L40 16l-1.6-4.4L34 10l4.4-1.6z" fill="#ffc93d" />
    </svg>
  );
}

export function Logo({ tagline = true }: { tagline?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-xl font-extrabold tracking-wide text-white">NEXORA</span>
        {tagline && <span className="mt-1 text-[10px] font-semibold tracking-wider text-gold-400">Learn • Practise • Master</span>}
      </span>
    </span>
  );
}
