import type { ComponentProps } from "react";

const inputCls =
  "focus-ring h-12 w-full rounded-xl border border-indigo-glow/30 bg-night-800 px-4 text-[15px] text-white placeholder:text-ink-400 aria-[invalid=true]:border-bad";

export function Field({ label, error, hint, name, ...props }: ComponentProps<"input"> & { label: string; error?: string; hint?: string; name: string }) {
  const id = `f-${name}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink-200">
        {label}
      </label>
      <input id={id} name={name} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined} className={inputCls} {...props} />
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-xs text-ink-400">{hint}</p>}
      {error && <p id={`${id}-err`} className="mt-1 text-sm text-bad">{error}</p>}
    </div>
  );
}

export function Select({
  label,
  name,
  options,
  error,
  hint,
  ...props
}: ComponentProps<"select"> & { label: string; name: string; options: [string, string][]; error?: string; hint?: string }) {
  const id = `f-${name}`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink-200">
        {label}
      </label>
      <select id={id} name={name} aria-invalid={!!error} className={inputCls} {...props}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      {hint && !error && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
      {error && <p className="mt-1 text-sm text-bad">{error}</p>}
    </div>
  );
}
