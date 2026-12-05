/**
 * Streak maths (pure, testable). Days are calendar days in Zimbabwe (Africa/Harare, UTC+2, no DST),
 * written as "YYYY-MM-DD". A day counts when the learner had at least one answer checked.
 */
export const DAILY_GOAL = 5;

export function harareDay(d: Date = new Date()) {
  return new Date(d.getTime() + 2 * 3600_000).toISOString().slice(0, 10);
}

function shift(day: string, by: number) {
  const t = new Date(`${day}T00:00:00Z`).getTime() + by * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export type Streak = {
  current: number;
  best: number;
  /** oldest → today */
  week: { day: string; active: boolean }[];
  /** true when the streak is alive but today has no activity yet */
  atRisk: boolean;
};

export function computeStreak(activeDays: Iterable<string>, today: string): Streak {
  const set = new Set(activeDays);
  // the streak survives until the end of the day after the last active day
  let cur = 0;
  let day = set.has(today) ? today : shift(today, -1);
  while (set.has(day)) {
    cur++;
    day = shift(day, -1);
  }
  let best = 0;
  for (const d of [...set].sort()) {
    if (set.has(shift(d, -1))) continue; // not the start of a run
    let n = 0;
    while (set.has(shift(d, n))) n++;
    best = Math.max(best, n);
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = shift(today, i - 6);
    return { day: d, active: set.has(d) };
  });
  return { current: cur, best, week, atRisk: cur > 0 && !set.has(today) };
}
