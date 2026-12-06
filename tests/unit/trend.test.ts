import { describe, expect, it } from "vitest";
import { buildTrend, weekStart } from "@/server/learning/trend";

describe("progress trend", () => {
  it("weeks start on Monday, Harare time", () => {
    expect(weekStart(new Date("2026-12-06T12:00:00Z"))).toBe("2026-11-30"); // Sunday → previous Monday
    expect(weekStart(new Date("2026-12-06T22:30:00Z"))).toBe("2026-12-07"); // 00:30 Monday in Harare
  });

  it("counts answers per week and replays mastery events to the end of each week", () => {
    const now = new Date("2026-12-06T12:00:00Z");
    const t = buildTrend(
      [
        { createdAt: new Date("2026-11-25T10:00:00Z"), isCorrect: true },
        { createdAt: new Date("2026-11-26T10:00:00Z"), isCorrect: false },
        { createdAt: new Date("2026-12-02T10:00:00Z"), isCorrect: true },
      ],
      [
        { objectiveId: "a", toState: "verified", createdAt: new Date("2026-11-26T11:00:00Z") },
        { objectiveId: "b", toState: "verified", createdAt: new Date("2026-12-01T09:00:00Z") },
        { objectiveId: "a", toState: "practising", createdAt: new Date("2026-12-03T09:00:00Z") },
        { objectiveId: "b", toState: "revision_due", createdAt: new Date("2026-12-04T09:00:00Z") },
      ],
      now,
    );
    expect(t).toHaveLength(8);
    expect(t.at(-1)!.start).toBe("2026-11-30");
    expect(t.at(-2)).toMatchObject({ start: "2026-11-23", answered: 2, correct: 1, verified: 1 });
    // this week: a dropped back to practising; b is verified-but-due, which still counts as verified
    expect(t.at(-1)).toMatchObject({ answered: 1, correct: 1, verified: 1 });
    expect(t[0]).toMatchObject({ answered: 0, verified: 0 });
  });
});
