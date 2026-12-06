"use client";

import { useState } from "react";

export type TrendWeek = { start: string; label: string; answered: number; correct: number; verified: number };

const W = 320;
const H = 150;
const PAD = { l: 28, r: 8, t: 12, b: 22 };
const IW = W - PAD.l - PAD.r;
const IH = H - PAD.t - PAD.b;

/** Axis top: a whole number whose half is also whole, so the three gridlines read 0 / n / 2n. */
function niceMax(v: number) {
  if (v <= 4) return 4;
  const step = v <= 10 ? 2 : v <= 20 ? 4 : v <= 50 ? 10 : 20;
  return Math.ceil(v / step) * step;
}

function Grid({ max }: { max: number }) {
  const ticks = [0, max / 2, max];
  return (
    <g>
      {ticks.map((t) => {
        const y = PAD.t + IH - (t / max) * IH;
        return (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} stroke="#9aa8d6" strokeOpacity={t === 0 ? 0.45 : 0.15} strokeWidth={1} />
            <text x={PAD.l - 6} y={y + 3} textAnchor="end" fontSize={9} fill="#9aa8d6">
              {Number.isInteger(t) ? t : t.toFixed(1)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function XLabels({ weeks, x }: { weeks: TrendWeek[]; x: (i: number) => number }) {
  return (
    <g>
      {weeks.map((w, i) =>
        i % 2 === weeks.length % 2 || i === weeks.length - 1 ? (
          <text key={w.start} x={x(i)} y={H - 6} textAnchor="middle" fontSize={9} fill="#9aa8d6">
            {i === weeks.length - 1 ? "This wk" : w.label}
          </text>
        ) : null,
      )}
    </g>
  );
}

function Tooltip({ x, lines }: { x: number; lines: string[] }) {
  const left = Math.min(Math.max(x - 70, 0), W - 140);
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-7 z-10 w-[140px] rounded-lg border border-indigo-glow/30 bg-night-900 px-2.5 py-1.5 text-xs shadow-lg"
      style={{ left: `${(left / W) * 100}%` }}
    >
      <p className="font-semibold text-white">{lines[0]}</p>
      {lines.slice(1).map((l) => (
        <p key={l} className="text-ink-200">
          {l}
        </p>
      ))}
    </div>
  );
}

function AnsweredChart({ weeks }: { weeks: TrendWeek[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...weeks.map((w) => w.answered)));
  const slot = IW / weeks.length;
  const bw = Math.min(22, slot - 6);
  const x = (i: number) => PAD.l + slot * i + slot / 2;
  return (
    <figure className="relative">
      <figcaption className="mb-1 text-sm font-semibold text-white">Questions answered each week</figcaption>
      {hover !== null && (
        <Tooltip
          x={x(hover)}
          lines={[
            `Week of ${weeks[hover].label}`,
            `${weeks[hover].answered} answered`,
            weeks[hover].answered ? `${weeks[hover].correct} correct (${Math.round((weeks[hover].correct / weeks[hover].answered) * 100)}%)` : "No answers",
          ]}
        />
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Bar chart of questions answered per week for the last 8 weeks" onMouseLeave={() => setHover(null)}>
        <Grid max={max} />
        {weeks.map((w, i) => {
          const h = (w.answered / max) * IH;
          const y = PAD.t + IH - h;
          return (
            <g key={w.start}>
              {h > 0 && (
                <path
                  d={`M${x(i) - bw / 2},${PAD.t + IH} V${y + Math.min(4, h)} Q${x(i) - bw / 2},${y} ${x(i) - bw / 2 + Math.min(4, h)},${y} H${x(i) + bw / 2 - Math.min(4, h)} Q${x(i) + bw / 2},${y} ${x(i) + bw / 2},${y + Math.min(4, h)} V${PAD.t + IH} Z`}
                  fill="#6d6bff"
                  opacity={hover === null || hover === i ? 1 : 0.45}
                />
              )}
              {/* hit target wider than the bar */}
              <rect
                x={PAD.l + slot * i}
                y={PAD.t}
                width={slot}
                height={IH}
                fill="transparent"
                tabIndex={0}
                aria-label={`Week of ${w.label}: ${w.answered} answered, ${w.correct} correct`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onTouchStart={() => setHover(i)}
              />
            </g>
          );
        })}
        <XLabels weeks={weeks} x={x} />
      </svg>
    </figure>
  );
}

function VerifiedChart({ weeks, total }: { weeks: TrendWeek[]; total: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(total, ...weeks.map((w) => w.verified)));
  const step = IW / (weeks.length - 1);
  const x = (i: number) => PAD.l + step * i;
  const y = (v: number) => PAD.t + IH - (v / max) * IH;
  const path = weeks.map((w, i) => `${i ? "L" : "M"}${x(i)},${y(w.verified)}`).join(" ");
  const lastI = weeks.length - 1;
  return (
    <figure className="relative">
      <figcaption className="mb-1 text-sm font-semibold text-white">Objectives verified (of {total})</figcaption>
      {hover !== null && <Tooltip x={x(hover)} lines={[`End of week of ${weeks[hover].label}`, `${weeks[hover].verified} of ${total} verified`]} />}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Line chart of objectives verified at the end of each of the last 8 weeks" onMouseLeave={() => setHover(null)}>
        <Grid max={max} />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + IH} stroke="#9aa8d6" strokeOpacity={0.35} strokeWidth={1} />}
        <path d={path} fill="none" stroke="#2fd6f5" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {(hover !== null ? [hover] : [lastI]).map((i) => (
          <circle key={i} cx={x(i)} cy={y(weeks[i].verified)} r={4} fill="#2fd6f5" stroke="#0d1533" strokeWidth={2} />
        ))}
        {hover === null && (
          <text x={x(lastI) - 6} y={y(weeks[lastI].verified) - 8} textAnchor="end" fontSize={10} fontWeight={700} fill="#eef2ff">
            {weeks[lastI].verified}
          </text>
        )}
        {weeks.map((w, i) => (
          <rect
            key={w.start}
            x={x(i) - step / 2}
            y={PAD.t}
            width={step}
            height={IH}
            fill="transparent"
            tabIndex={0}
            aria-label={`End of week of ${w.label}: ${w.verified} of ${total} verified`}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onTouchStart={() => setHover(i)}
          />
        ))}
        <XLabels weeks={weeks} x={x} />
      </svg>
    </figure>
  );
}

/** Two single-series charts (never one chart with two y-scales), plus the same numbers as a table. */
export function TrendCharts({ weeks, totalObjectives }: { weeks: TrendWeek[]; totalObjectives: number }) {
  return (
    <div>
      <div className="grid gap-6 sm:grid-cols-2">
        <AnsweredChart weeks={weeks} />
        <VerifiedChart weeks={weeks} total={totalObjectives} />
      </div>
      <details className="mt-3 text-sm">
        <summary className="focus-ring cursor-pointer rounded text-xs text-ink-400 hover:text-white">Show as a table</summary>
        <table className="mt-2 w-full text-left text-xs">
          <thead className="text-ink-400">
            <tr>
              <th className="py-1 font-semibold">Week of</th>
              <th className="font-semibold">Answered</th>
              <th className="font-semibold">Correct</th>
              <th className="font-semibold">Verified (end of week)</th>
            </tr>
          </thead>
          <tbody className="text-ink-200">
            {weeks.map((w) => (
              <tr key={w.start} className="border-t border-indigo-glow/10">
                <td className="py-1">{w.label}</td>
                <td>{w.answered}</td>
                <td>{w.correct}</td>
                <td>{w.verified}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
