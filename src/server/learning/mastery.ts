/**
 * NEXORA mastery rules — deterministic, versioned, recomputable from stored evidence.
 * The AI never writes mastery. Thresholds are pilot values to be calibrated with teachers.
 */

export const MASTERY_RULES_VERSION = "mastery-rules-2026.1";

export const MASTERY_CONFIG = {
  /** practice/verification answers considered for provisional mastery */
  window: 3,
  /** independent correct answers needed inside the window */
  minIndependentCorrect: 2,
  /** ...on at least this many different questions */
  minDistinctQuestions: 2,
  /** ...with at least one at or above this difficulty */
  minDifficulty: 2,
  /** spaced review intervals in days after verification */
  reviewIntervalsDays: [3, 7, 14, 30, 60],
} as const;

export type MasteryState =
  | "not_started"
  | "diagnosing"
  | "learning"
  | "practising"
  | "provisional"
  | "verified"
  | "revision_due";

export type Evidence = {
  answerId: string;
  questionId: string;
  phase: "diagnostic" | "practice" | "verification";
  isCorrect: boolean;
  independent: boolean;
  difficulty: number;
  createdAt: Date;
  /** misconception detected in this answer */
  misconceptionId: string | null;
  /** misconceptions this question is able to detect (its tagged distractors / common errors) */
  detectableMisconceptionIds: string[];
};

export type MasteryResult = {
  state: MasteryState;
  score: number;
  evidenceCount: number;
  activeMisconceptionIds: string[];
  verifiedAt: Date | null;
  reviewStage: number;
  nextReviewAt: Date | null;
  /** plain-language reason for the current state — shown to the learner */
  reason: string;
  /** the answers that justify the current state */
  evidenceAnswerIds: string[];
};

const DAY = 24 * 60 * 60 * 1000;

function credit(e: Evidence) {
  return e.isCorrect ? (e.independent ? 1 : 0.5) : 0;
}

/**
 * A misconception is active when the most recent answer to a question that could reveal it
 * did reveal it. Answering such a question correctly later resolves it.
 */
export function activeMisconceptions(evidence: Evidence[]): string[] {
  const latest = new Map<string, boolean>();
  for (const e of evidence) {
    for (const m of e.detectableMisconceptionIds) latest.set(m, e.misconceptionId === m);
    if (e.misconceptionId && !e.detectableMisconceptionIds.includes(e.misconceptionId))
      latest.set(e.misconceptionId, true);
  }
  return [...latest.entries()].filter(([, active]) => active).map(([m]) => m);
}

function provisionalCheck(practiceLike: Evidence[], active: string[]) {
  const w = practiceLike.slice(-MASTERY_CONFIG.window);
  const good = w.filter((e) => e.isCorrect && e.independent);
  const ok =
    good.length >= MASTERY_CONFIG.minIndependentCorrect &&
    new Set(good.map((e) => e.questionId)).size >= MASTERY_CONFIG.minDistinctQuestions &&
    good.some((e) => e.difficulty >= MASTERY_CONFIG.minDifficulty) &&
    active.length === 0;
  return { ok, window: w, good };
}

/** Folds the evidence (oldest first) through the rules. Pure: same evidence + now ⇒ same result. */
export function computeMastery(evidenceIn: Evidence[], now: Date): MasteryResult {
  const evidence = [...evidenceIn].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  let state: MasteryState = "not_started";
  let reason = "No answers yet.";
  let evidenceIds: string[] = [];
  let verifiedAt: Date | null = null;
  let reviewStage = 0;
  let nextReviewAt: Date | null = null;

  const seen: Evidence[] = [];
  for (const e of evidence) {
    seen.push(e);
    const practiceLike = seen.filter((x) => x.phase !== "diagnostic");
    const active = activeMisconceptions(seen);

    if (state === "verified") {
      if (!e.isCorrect) {
        state = "practising";
        reviewStage = 0;
        nextReviewAt = null;
        reason = "An answer after verification was incorrect, so this needs more practice.";
        evidenceIds = [e.answerId];
      } else if (e.independent && nextReviewAt && e.createdAt >= nextReviewAt) {
        reviewStage = Math.min(reviewStage + 1, MASTERY_CONFIG.reviewIntervalsDays.length);
        const days = MASTERY_CONFIG.reviewIntervalsDays[reviewStage - 1];
        nextReviewAt = new Date(e.createdAt.getTime() + days * DAY);
        state = "verified";
        reason = `Review answered correctly — next review in ${days} days.`;
        evidenceIds = [e.answerId];
      }
      continue;
    }

    if (e.phase === "diagnostic") {
      if (practiceLike.length === 0) {
        state = "diagnosing";
        reason = e.isCorrect
          ? "Diagnostic answered correctly — practice is still needed to show it independently."
          : "Diagnostic shows a gap to work on.";
        evidenceIds = seen.filter((x) => x.phase === "diagnostic").map((x) => x.answerId);
      }
      continue;
    }

    const prev: MasteryState = state;
    const check = provisionalCheck(practiceLike, active);

    if (e.phase === "verification") {
      if (prev === "provisional" && e.isCorrect && e.independent && active.length === 0) {
        state = "verified";
        verifiedAt = e.createdAt;
        reviewStage = 1;
        nextReviewAt = new Date(e.createdAt.getTime() + MASTERY_CONFIG.reviewIntervalsDays[0] * DAY);
        reason = "A fresh question was answered correctly without hints after reaching provisional mastery.";
        evidenceIds = [...check.good.map((x) => x.answerId), e.answerId];
        continue;
      }
      if (!e.isCorrect) {
        state = "practising";
        reason = "The verification question was not answered correctly, so more practice is needed.";
        evidenceIds = [e.answerId];
        continue;
      }
    }

    if (check.ok) {
      state = "provisional";
      reason = `${check.good.length} of the last ${check.window.length} answers were correct without hints — ready for an independent check.`;
      evidenceIds = check.window.map((x) => x.answerId);
    } else if (!practiceLike.some((x) => x.isCorrect && x.independent)) {
      state = "learning";
      reason = "No independent correct answer yet.";
      evidenceIds = check.window.map((x) => x.answerId);
    } else {
      state = "practising";
      reason =
        active.length > 0
          ? "A misconception was detected in a recent answer and needs to be resolved."
          : "Some correct answers, but not yet consistent or independent enough.";
      evidenceIds = check.window.map((x) => x.answerId);
    }
  }

  if (state === "verified" && nextReviewAt && now >= nextReviewAt) {
    state = "revision_due";
    reason = "Verified earlier — it's time for a spaced review to keep it secure.";
  }

  const practiceLike = evidence.filter((x) => x.phase !== "diagnostic");
  const recent = practiceLike.slice(-5);
  const diag = evidence.filter((x) => x.phase === "diagnostic");
  let score = 0;
  if (recent.length) score = recent.reduce((s, e) => s + credit(e), 0) / recent.length;
  else if (diag.length) score = (diag.reduce((s, e) => s + credit(e), 0) / diag.length) * 0.5;
  if (state === "verified") score = Math.max(score, 0.9);

  return {
    state,
    score: Math.round(score * 100) / 100,
    evidenceCount: evidence.length,
    activeMisconceptionIds: activeMisconceptions(evidence),
    verifiedAt,
    reviewStage,
    nextReviewAt,
    reason,
    evidenceAnswerIds: evidenceIds,
  };
}
