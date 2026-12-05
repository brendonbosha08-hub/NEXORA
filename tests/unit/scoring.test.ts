import { describe, expect, it } from "vitest";
import { parseNumericAnswer, scoreNumeric } from "@/server/learning/scoring";
import { validateCatalog } from "../../content/validate";
import { catalog } from "../../content/catalog";

describe("parseNumericAnswer", () => {
  it.each([
    ["0.5", 0.5],
    ["0,5", 0.5],
    [".5", 0.5],
    ["3000", 3000],
    ["3 000", 3000],
    ["3,000", 3000],
    ["3000N", 3000],
    ["3000 n", 3000],
    ["1.5 m/s²", 1.5],
    ["2.5m/s^2", 2.5],
    ["2.5 m/s2", 2.5],
    ["3 kg", 3],
    ["1/2", 0.5],
    ["-4", -4],
    ["0,333", 0.333],
    ["x = 4", 4],
    ["x=-2.5", -2.5],
    ["$3", 3],
    ["US$ 15", 15],
    ["3 dollars", 3],
    ["5 years", 5],
    ["8 m", 8],
    ["25 learners", 25],
  ])("%s → %s", (raw, expected) => {
    expect(parseNumericAnswer(raw)).toBeCloseTo(expected, 6);
  });

  it.each(["", "abc", "two", "3 + 4", "1/0", "no idea", "x = ?"])("rejects %s", (raw) => {
    expect(parseNumericAnswer(raw)).toBeNull();
  });
});

describe("scoreNumeric", () => {
  const key = {
    value: 2,
    tolerance: 0.01,
    unit: "m/s²",
    commonErrors: [
      { value: 3, misconception: "APPLIED_NOT_RESULTANT" },
      { value: 4, misconception: "ADD_OPPOSING" },
    ],
  };
  it("accepts the correct value within tolerance", () => {
    expect(scoreNumeric("2", key).isCorrect).toBe(true);
    expect(scoreNumeric("2.01 m/s²", key).isCorrect).toBe(true);
  });
  it("rejects values outside tolerance", () => {
    expect(scoreNumeric("2.1", key).isCorrect).toBe(false);
  });
  it("maps common wrong values to misconceptions", () => {
    expect(scoreNumeric("3", key)).toMatchObject({ isCorrect: false, misconceptionCode: "APPLIED_NOT_RESULTANT" });
    expect(scoreNumeric("4 m/s^2", key)).toMatchObject({ isCorrect: false, misconceptionCode: "ADD_OPPOSING" });
  });
  it("wrong answer with no known pattern has no misconception", () => {
    expect(scoreNumeric("7", key)).toMatchObject({ isCorrect: false, misconceptionCode: null });
  });
  it("flags unreadable answers", () => {
    expect(scoreNumeric("I don't know", key).unreadable).toBe(true);
  });
});

describe("curriculum content", () => {
  it("passes structural validation", () => {
    expect(validateCatalog(catalog)).toEqual([]);
  });
  it("every numeric key is consistent with its worked solution", () => {
    for (const subj of catalog)
      for (const t of subj.topics)
        for (const o of t.objectives)
          for (const q of o.questions)
            if (q.type === "numeric") {
              const plain = q.solution.replace(/\\,/g, "").replace(/\s/g, "");
              expect(plain, q.code).toContain(`=${q.answer}`);
            }
  });
});

import { computeStreak, harareDay } from "@/lib/streak";

describe("streaks", () => {
  it("counts consecutive days ending today or yesterday", () => {
    expect(computeStreak(["2026-12-03", "2026-12-04", "2026-12-05"], "2026-12-05")).toMatchObject({ current: 3, best: 3, atRisk: false });
    // nothing yet today: still alive, but at risk
    expect(computeStreak(["2026-12-03", "2026-12-04"], "2026-12-05")).toMatchObject({ current: 2, atRisk: true });
    // a missed day breaks it; best remembers the longest run
    expect(computeStreak(["2026-11-01", "2026-11-02", "2026-11-03", "2026-12-04"], "2026-12-06")).toMatchObject({ current: 0, best: 3 });
    // across a month boundary
    expect(computeStreak(["2026-11-30", "2026-12-01"], "2026-12-01").current).toBe(2);
    const w = computeStreak(["2026-12-05"], "2026-12-05").week;
    expect(w).toHaveLength(7);
    expect(w.at(-1)).toEqual({ day: "2026-12-05", active: true });
  });
  it("uses Zimbabwe's calendar day", () => {
    expect(harareDay(new Date("2026-12-05T21:30:00Z"))).toBe("2026-12-05");
    expect(harareDay(new Date("2026-12-05T22:30:00Z"))).toBe("2026-12-06");
  });
});
