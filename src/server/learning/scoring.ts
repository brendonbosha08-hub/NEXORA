import type { NumericKey } from "@/server/db/schema";

/**
 * Parses a learner's numeric answer. Accepts things learners actually type:
 * "0.5", "0,5", "3 000", "3000N", "1.5 m/s²", "2.5m/s^2", "-4", "1/2".
 * Returns null when no single number can be read.
 */
export function parseNumericAnswer(raw: string): number | null {
  let s = raw.trim().toLowerCase();
  if (!s) return null;
  // drop trailing units (letters, /, ², ^, spaces after the number)
  s = s.replace(/(newtons?|n|kg|m\s*\/\s*s\s*(\^?\s*2|²)?|m\/s|ms-2|ms⁻²)\s*$/i, "").trim();
  // thousands separators written as spaces: "3 000" or "10 000"
  if (/^-?\d{1,3}( \d{3})+([.,]\d+)?$/.test(s)) s = s.replace(/ /g, "");
  // simple fraction
  const frac = s.match(/^(-?\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)$/);
  if (frac) {
    const num = Number(frac[1].replace(",", "."));
    const den = Number(frac[2].replace(",", "."));
    return den === 0 ? null : num / den;
  }
  // decimal comma (only when it isn't a thousands separator like 3,000)
  if (/^-?\d+,\d{1,2}$/.test(s) || /^-?\d+,\d{4,}$/.test(s) || /^-?0,\d+$/.test(s)) s = s.replace(",", ".");
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  if (!/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function within(value: number, target: number, relTol: number) {
  if (target === 0) return Math.abs(value) <= relTol;
  return Math.abs(value - target) <= Math.abs(target) * relTol;
}

export type ScoreResult = {
  isCorrect: boolean;
  normalised: string;
  /** misconception code detected deterministically, if any */
  misconceptionCode: string | null;
  /** answer could not be read at all (not counted as evidence) */
  unreadable?: boolean;
};

export function scoreNumeric(raw: string, key: NumericKey & { commonErrors?: { value: number; misconception: string }[] }): ScoreResult {
  const n = parseNumericAnswer(raw);
  if (n === null) return { isCorrect: false, normalised: raw.trim(), misconceptionCode: null, unreadable: true };
  if (within(n, key.value, key.tolerance)) return { isCorrect: true, normalised: String(n), misconceptionCode: null };
  // common errors use a slightly wider tolerance (rounding in intermediate steps)
  const err = key.commonErrors?.find((e) => within(n, e.value, Math.max(key.tolerance, 0.02)));
  return { isCorrect: false, normalised: String(n), misconceptionCode: err?.misconception ?? null };
}
