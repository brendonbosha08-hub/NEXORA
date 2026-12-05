"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Interactive F = ma lab. Pure client-side physics (no data sent anywhere). Learners change the
 * force, the mass and friction, predict, then run the cart and compare with their last run.
 * Lab practice is not assessment evidence and never changes mastery.
 */

const FRICTION = 6; // N, when friction is on
const RUN_SECONDS = 2;
const TRACK = { x0: 40, x1: 680 }; // px
const MAX_DIST = 0.5 * (60 / 1) * RUN_SECONDS ** 2; // the biggest possible run fills the track

type Result = { F: number; m: number; friction: boolean; f: number; R: number; a: number; v: number; s: number };

function physics(F: number, m: number, friction: boolean): Result {
  const f = friction ? Math.min(F, FRICTION) : 0; // static friction can only balance, never reverse, the push
  const R = F - f;
  const a = R / m;
  return { F, m, friction, f, R, a, v: a * RUN_SECONDS, s: 0.5 * a * RUN_SECONDS ** 2 };
}

const fmt = (n: number) => (Math.abs(n - Math.round(n)) < 1e-9 ? String(Math.round(n)) : n.toFixed(2).replace(/0$/, ""));

function reducedMotion() {
  return document.documentElement.dataset.motion === "reduced" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const CHALLENGES = [
  {
    q: "Keep the force the same and double the mass. What happens to the acceleration?",
    options: ["It doubles", "It halves", "It stays the same"],
    answer: 1,
    explain: "a = F ÷ m: mass is on the bottom, so twice the mass gives half the acceleration. Try 20 N on 2 kg, then on 4 kg.",
  },
  {
    q: "Friction is on (6 N). You push with exactly 6 N. What does the cart do?",
    options: ["It speeds up slowly", "It stays still", "It moves backwards"],
    answer: 1,
    explain: "The push and friction are balanced, so the resultant force is zero and the acceleration is zero. Turn friction on, set 6 N and run it.",
  },
] as const;

export function ForceLab() {
  const [F, setF] = useState(20);
  const [m, setM] = useState(4);
  const [friction, setFriction] = useState(false);
  const [t, setT] = useState(0); // seconds into the current run
  const [run, setRun] = useState<Result | null>(null);
  const [last, setLast] = useState<Result | null>(null);
  const [picked, setPicked] = useState<(number | null)[]>(CHALLENGES.map(() => null));
  const raf = useRef<number | null>(null);

  const live = physics(F, m, friction);
  const target = !friction && m === 4 && F === 20; // challenge 3: a = 5 m/s² with 4 kg
  const running = run !== null && t < RUN_SECONDS;

  useEffect(() => () => {
    if (raf.current) cancelAnimationFrame(raf.current);
  }, []);

  function go() {
    if (raf.current) cancelAnimationFrame(raf.current);
    if (run) setLast(run);
    const r = physics(F, m, friction);
    setRun(r);
    if (reducedMotion()) {
      setT(RUN_SECONDS);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const el = Math.min((now - start) / 1000, RUN_SECONDS);
      setT(el);
      if (el < RUN_SECONDS) raf.current = requestAnimationFrame(tick);
    };
    setT(0);
    raf.current = requestAnimationFrame(tick);
  }

  const xFor = (r: Result | null, time: number) => {
    if (!r) return TRACK.x0;
    const s = 0.5 * r.a * time ** 2;
    return TRACK.x0 + (s / MAX_DIST) * (TRACK.x1 - TRACK.x0);
  };
  const cartX = run ? xFor(run, t) : TRACK.x0;
  const ghostX = last ? xFor(last, RUN_SECONDS) : null;
  const shown = run && !running ? run : null;

  // arrows scale with force; drawn on the cart at rest so learners can read them
  const arrow = (n: number) => Math.max(0, Math.min(n, 60)) * 1.4;

  return (
    <div className="space-y-4">
      <div className="surface surface-glow overflow-hidden p-3 sm:p-5">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1 text-sm">
          <span className="font-bold text-white">
            Push {F} N{friction ? ` · friction ${fmt(live.f)} N` : ""} · mass {m} kg
          </span>
          <span className="text-cyan-glow tabular-nums">
            t = {t.toFixed(1)} s{run ? ` · speed ${fmt(run.a * t)} m/s` : ""}
          </span>
        </div>
        <svg viewBox="0 30 720 170" className="w-full" role="img" aria-label={`Cart of ${m} kilograms pushed with ${F} newtons${friction ? ` against ${live.f} newtons of friction` : ""}. Resultant force ${fmt(live.R)} newtons, acceleration ${fmt(live.a)} metres per second squared.`}>
          <defs>
            <marker id="ah-push" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="#22d3ee" />
            </marker>
            <marker id="ah-fric" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="#f87171" />
            </marker>
          </defs>
          {/* track with 10 m marks */}
          <line x1={TRACK.x0} y1="150" x2={TRACK.x1 + 20} y2="150" stroke="#2b3d7a" strokeWidth="3" />
          {Array.from({ length: 13 }, (_, i) => {
            const x = TRACK.x0 + (i * 10 * (TRACK.x1 - TRACK.x0)) / MAX_DIST;
            return x <= TRACK.x1 + 20 ? (
              <g key={i}>
                <line x1={x} y1="150" x2={x} y2="160" stroke="#2b3d7a" strokeWidth="2" />
                {i % 2 === 0 && (
                  <text x={x} y="186" fontSize="20" fill="#8a97c4" textAnchor="middle">
                    {i * 10}m
                  </text>
                )}
              </g>
            ) : null;
          })}
          {friction && <rect x={TRACK.x0} y="151" width={TRACK.x1 - TRACK.x0 + 20} height="4" fill="#f87171" opacity="0.25" />}
          {/* ghost of the previous run */}
          {ghostX !== null && (
            <g opacity="0.3" transform={`translate(${ghostX - 48},${150 - 149 * 1.6}) scale(1.6)`}>
              <rect x="0" y="108" width="60" height="30" rx="6" fill="#8a97c4" />
              <text x="30" y="102" fontSize="11" fill="#8a97c4" textAnchor="middle">
                last run
              </text>
            </g>
          )}
          {/* cart */}
          <g transform={`translate(${cartX - 48},${150 - 149 * 1.6}) scale(1.6)`}>
            {Array.from({ length: Math.min(m, 12) }, (_, i) => (
              <rect key={i} x={4 + (i % 6) * 9} y={96 - Math.floor(i / 6) * 9} width="8" height="8" rx="1.5" fill="#fbbf24" />
            ))}
            <rect x="0" y="108" width="60" height="30" rx="6" fill="#6366f1" />
            <circle cx="14" cy="142" r="7" fill="#0b1230" stroke="#c7d2fe" strokeWidth="2" />
            <circle cx="46" cy="142" r="7" fill="#0b1230" stroke="#c7d2fe" strokeWidth="2" />
            {!running && F > 0 && (
              <line x1="62" y1="122" x2={62 + arrow(F)} y2="122" stroke="#22d3ee" strokeWidth="4" markerEnd="url(#ah-push)" />
            )}
            {!running && live.f > 0 && (
              <line x1="-2" y1="130" x2={-2 - arrow(live.f)} y2="130" stroke="#f87171" strokeWidth="4" markerEnd="url(#ah-fric)" />
            )}
          </g>
        </svg>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface space-y-4 p-5">
          <Slider label="Push (applied force)" unit="N" min={0} max={60} step={2} value={F} onChange={setF} />
          <Slider label="Mass of the cart" unit="kg" min={1} max={12} step={1} value={m} onChange={setM} />
          <label className="flex cursor-pointer items-center justify-between gap-4">
            <span>
              <span className="block text-sm font-semibold text-white">Friction</span>
              <span className="block text-xs text-ink-400">A rough floor that pushes back with up to {FRICTION} N</span>
            </span>
            <input
              type="checkbox"
              checked={friction}
              onChange={(e) => setFriction(e.target.checked)}
              className="focus-ring h-6 w-11 cursor-pointer appearance-none rounded-full bg-night-600 transition before:block before:h-5 before:w-5 before:translate-x-0.5 before:rounded-full before:bg-white before:transition checked:bg-cyan-glow checked:before:translate-x-5.5"
            />
          </label>
          <button type="button" onClick={go} disabled={running} className="focus-ring w-full rounded-full bg-gold-400 px-5 py-3 font-bold text-night-950 hover:bg-gold-500 disabled:opacity-60">
            {running ? "Running…" : `Run for ${RUN_SECONDS} seconds`}
          </button>
        </div>

        <div className="surface p-5" aria-live="polite">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-400">Newton&apos;s Second Law, live</p>
          <dl className="mt-3 space-y-2 text-sm">
            <Row k="Resultant force" v={`${fmt(live.F)} − ${fmt(live.f)} = ${fmt(live.R)} N`} />
            <Row k="Acceleration" v={`a = F ÷ m = ${fmt(live.R)} ÷ ${m} = ${fmt(live.a)} m/s²`} strong />
            {shown && (
              <>
                <Row k={`Speed after ${RUN_SECONDS} s`} v={`v = a × t = ${fmt(shown.v)} m/s`} />
                <Row k="Distance" v={`s = ½ a t² = ${fmt(shown.s)} m`} />
              </>
            )}
          </dl>
          {live.R === 0 && F > 0 && <p className="mt-3 text-sm text-ok">Balanced forces: resultant zero, so no acceleration.</p>}
          {last && shown && (
            <p className="mt-3 text-sm text-ink-200">
              Compared with your last run: acceleration {shown.a > last.a ? "went up" : shown.a < last.a ? "went down" : "is the same"} ({fmt(last.a)} → {fmt(shown.a)} m/s²).
            </p>
          )}
        </div>
      </div>

      <div className="surface p-5">
        <h2 className="font-bold text-white">Predict, then test</h2>
        <p className="mt-1 text-xs text-ink-400">Make a prediction, then use the lab to check it. Lab practice isn&apos;t counted in your Mastery Passport.</p>
        <ol className="mt-4 space-y-5">
          {CHALLENGES.map((c, i) => (
            <li key={i}>
              <p className="text-sm font-semibold text-white">
                {i + 1}. {c.q}
              </p>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={`Prediction ${i + 1}`}>
                {c.options.map((o, j) => {
                  const chosen = picked[i] === j;
                  const style =
                    picked[i] === null
                      ? "border-indigo-glow/30 text-ink-100 hover:bg-white/5"
                      : j === c.answer
                        ? "border-ok/60 bg-ok/10 text-white"
                        : chosen
                          ? "border-bad/60 bg-bad/10 text-white"
                          : "border-indigo-glow/20 text-ink-400";
                  return (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => setPicked((p) => p.map((x, k) => (k === i ? j : x)))}
                      className={`focus-ring rounded-full border px-3 py-1.5 text-sm ${style}`}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
              {picked[i] !== null && (
                <p className={`mt-2 text-sm ${picked[i] === c.answer ? "text-ok" : "text-ink-200"}`}>
                  {picked[i] === c.answer ? "Correct prediction! " : "Not quite. "}
                  {c.explain}
                </p>
              )}
            </li>
          ))}
          <li>
            <p className="text-sm font-semibold text-white">3. Set the lab so a 4 kg cart accelerates at exactly 5 m/s² with no friction.</p>
            <p className={`mt-2 text-sm ${target ? "text-ok" : "text-ink-300"}`}>
              {target ? "✓ That's it: F = m × a = 4 × 5 = 20 N. Run it to see." : "Hint: rearrange to F = m × a. Use the sliders."}
            </p>
          </li>
        </ol>
      </div>
    </div>
  );
}

function Slider({ label, unit, min, max, step, value, onChange }: { label: string; unit: string; min: number; max: number; step: number; value: number; onChange: (n: number) => void }) {
  const id = `lab-${label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-semibold text-white">
          {label}
        </label>
        <span className="text-lg font-extrabold text-cyan-glow tabular-nums">
          {value} {unit}
        </span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="focus-ring mt-2 w-full accent-cyan-glow" />
    </div>
  );
}

function Row({ k, v, strong = false }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4">
      <dt className="text-ink-300">{k}</dt>
      <dd className={`tabular-nums ${strong ? "font-bold text-white" : "text-ink-100"}`}>{v}</dd>
    </div>
  );
}
