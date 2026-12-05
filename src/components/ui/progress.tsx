export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="w-full" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-2 w-full overflow-hidden rounded-full bg-night-600/70">
        <div className="h-full rounded-full bg-gradient-to-r from-indigo-glow to-cyan-glow transition-[width]" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

export function ProgressRing({ value, size = 96, label }: { value: number; size?: number; label?: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="ring-g" x1="0" x2="1">
            <stop offset="0" stopColor="#6d6bff" />
            <stop offset="1" stopColor="#2fd6f5" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} stroke="#1b2b5e" strokeWidth="9" fill="none" />
        <circle cx="50" cy="50" r={r} stroke="url(#ring-g)" strokeWidth="9" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (v / 100) * c} />
      </svg>
      <span className="absolute text-xl font-extrabold text-white">
        {v}%<span className="sr-only"> {label}</span>
      </span>
    </div>
  );
}
