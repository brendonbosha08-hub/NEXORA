import { describe, expect, it } from "vitest";
import { computeMastery, activeMisconceptions, type Evidence, MASTERY_CONFIG } from "@/server/learning/mastery";

let n = 0;
const t0 = new Date("2026-12-01T08:00:00Z");
function ev(p: Partial<Evidence> & Pick<Evidence, "phase" | "isCorrect">): Evidence {
  n++;
  return {
    answerId: `a${n}`,
    questionId: p.questionId ?? `q${n}`,
    independent: true,
    difficulty: 2,
    createdAt: new Date(t0.getTime() + n * 60_000),
    misconceptionId: null,
    detectableMisconceptionIds: [],
    ...p,
  };
}
const DAY = 86_400_000;

describe("computeMastery", () => {
  it("no evidence → not_started", () => {
    expect(computeMastery([], t0).state).toBe("not_started");
  });

  it("diagnostic only → diagnosing, even when correct", () => {
    const r = computeMastery([ev({ phase: "diagnostic", isCorrect: true })], t0);
    expect(r.state).toBe("diagnosing");
    expect(r.score).toBeLessThanOrEqual(0.5);
  });

  it("wrong practice only → learning", () => {
    expect(computeMastery([ev({ phase: "practice", isCorrect: false })], t0).state).toBe("learning");
  });

  it("two independent correct on different questions → provisional", () => {
    const r = computeMastery(
      [ev({ phase: "practice", isCorrect: true }), ev({ phase: "practice", isCorrect: true })],
      t0,
    );
    expect(r.state).toBe("provisional");
    expect(r.evidenceAnswerIds).toHaveLength(2);
  });

  it("correct answers using hints do not reach provisional", () => {
    const r = computeMastery(
      [
        ev({ phase: "practice", isCorrect: true, independent: false }),
        ev({ phase: "practice", isCorrect: true, independent: false }),
        ev({ phase: "practice", isCorrect: true }),
      ],
      t0,
    );
    expect(r.state).toBe("practising");
  });

  it("repeating the same question does not count as distinct evidence", () => {
    const r = computeMastery(
      [ev({ phase: "practice", isCorrect: true, questionId: "same" }), ev({ phase: "practice", isCorrect: true, questionId: "same" })],
      t0,
    );
    expect(r.state).toBe("practising");
  });

  it("requires at least one question at the minimum difficulty", () => {
    const r = computeMastery(
      [ev({ phase: "practice", isCorrect: true, difficulty: 1 }), ev({ phase: "practice", isCorrect: true, difficulty: 1 })],
      t0,
    );
    expect(MASTERY_CONFIG.minDifficulty).toBe(2);
    expect(r.state).toBe("practising");
  });

  it("an active misconception blocks provisional until resolved", () => {
    const blocked = [
      ev({ phase: "practice", isCorrect: false, misconceptionId: "M", detectableMisconceptionIds: ["M"] }),
      ev({ phase: "practice", isCorrect: true }),
      ev({ phase: "practice", isCorrect: true }),
    ];
    expect(computeMastery(blocked, t0).state).toBe("practising");
    expect(computeMastery(blocked, t0).activeMisconceptionIds).toEqual(["M"]);
    const resolved = [...blocked, ev({ phase: "practice", isCorrect: true, detectableMisconceptionIds: ["M"] })];
    const r = computeMastery(resolved, t0);
    expect(r.activeMisconceptionIds).toEqual([]);
    expect(r.state).toBe("provisional");
  });

  it("verification only counts after provisional", () => {
    const early = computeMastery([ev({ phase: "verification", isCorrect: true })], t0);
    expect(early.state).not.toBe("verified");
  });

  it("provisional + correct independent verification → verified with review scheduled", () => {
    const p1 = ev({ phase: "practice", isCorrect: true });
    const p2 = ev({ phase: "practice", isCorrect: true });
    const v = ev({ phase: "verification", isCorrect: true });
    const r = computeMastery(
      [p1, p2, v],
      t0,
    );
    expect(r.state).toBe("verified");
    expect(r.verifiedAt).toEqual(v.createdAt);
    expect(r.nextReviewAt!.getTime() - v.createdAt.getTime()).toBe(MASTERY_CONFIG.reviewIntervalsDays[0] * DAY);
    expect(r.evidenceAnswerIds).toContain(v.answerId);
  });

  it("verification answered with hints does not verify", () => {
    const r = computeMastery(
      [
        ev({ phase: "practice", isCorrect: true }),
        ev({ phase: "practice", isCorrect: true }),
        ev({ phase: "verification", isCorrect: true, independent: false }),
      ],
      t0,
    );
    expect(r.state).not.toBe("verified");
  });

  it("failed verification demotes to practising", () => {
    const r = computeMastery(
      [ev({ phase: "practice", isCorrect: true }), ev({ phase: "practice", isCorrect: true }), ev({ phase: "verification", isCorrect: false })],
      t0,
    );
    expect(r.state).toBe("practising");
  });

  it("verified becomes revision_due once the review date passes", () => {
    const list = [ev({ phase: "practice", isCorrect: true }), ev({ phase: "practice", isCorrect: true }), ev({ phase: "verification", isCorrect: true })];
    const later = new Date(t0.getTime() + 10 * DAY);
    expect(computeMastery(list, later).state).toBe("revision_due");
  });

  it("successful review extends the interval; a wrong answer demotes", () => {
    const list = [ev({ phase: "practice", isCorrect: true }), ev({ phase: "practice", isCorrect: true }), ev({ phase: "verification", isCorrect: true })];
    const review = { ...ev({ phase: "practice", isCorrect: true }), createdAt: new Date(t0.getTime() + 4 * DAY) };
    const r = computeMastery([...list, review], new Date(t0.getTime() + 4 * DAY));
    expect(r.state).toBe("verified");
    expect(r.reviewStage).toBe(2);
    const wrong = { ...ev({ phase: "practice", isCorrect: false }), createdAt: new Date(t0.getTime() + 5 * DAY) };
    expect(computeMastery([...list, review, wrong], new Date(t0.getTime() + 5 * DAY)).state).toBe("practising");
  });

  it("is deterministic regardless of input order", () => {
    const list = [ev({ phase: "practice", isCorrect: true }), ev({ phase: "practice", isCorrect: false }), ev({ phase: "practice", isCorrect: true })];
    expect(computeMastery([...list].reverse(), t0)).toEqual(computeMastery(list, t0));
  });
});

describe("activeMisconceptions", () => {
  it("a misconception is resolved when a question that could reveal it is answered without it", () => {
    const a = ev({ phase: "practice", isCorrect: false, misconceptionId: "M", detectableMisconceptionIds: ["M", "K"] });
    const b = ev({ phase: "practice", isCorrect: true, detectableMisconceptionIds: ["M"] });
    expect(activeMisconceptions([a])).toEqual(["M"]);
    expect(activeMisconceptions([a, b])).toEqual([]);
  });
});
