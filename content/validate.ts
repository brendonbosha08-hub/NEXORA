import type { SubjectDef } from "./types";

/** Returns a list of human-readable problems. Empty list = content is structurally valid. */
export function validateCatalog(catalog: SubjectDef[]): string[] {
  const problems: string[] = [];
  const codes = new Set<string>();
  const unique = (code: string) => {
    if (codes.has(code)) problems.push(`Duplicate code ${code}`);
    codes.add(code);
  };

  const allMisconceptions = new Set<string>();
  const allTopicCodes = new Set<string>();
  for (const subj of catalog)
    for (const t of subj.topics) {
      allTopicCodes.add(t.code);
      for (const o of t.objectives) for (const m of o.misconceptions) allMisconceptions.add(m.code);
    }

  for (const subj of catalog) {
    unique(subj.code);
    for (const t of subj.topics) {
      unique(t.code);
      if (t.parentCode && !allTopicCodes.has(t.parentCode)) problems.push(`${t.code}: unknown parent ${t.parentCode}`);
      for (const p of t.prerequisiteCodes)
        if (!allTopicCodes.has(p)) problems.push(`${t.code}: unknown prerequisite ${p}`);
      if (t.status === "available" && t.objectives.length === 0)
        problems.push(`${t.code}: available topic has no objectives`);

      for (const o of t.objectives) {
        unique(o.code);
        o.misconceptions.forEach((m) => unique(m.code));
        const kinds = new Set(o.chunks.map((c) => c.kind));
        for (const k of ["explanation", "alt_explanation", "summary"] as const)
          if (!kinds.has(k)) problems.push(`${o.code}: missing ${k} chunk`);

        const remediated = new Set(o.chunks.filter((c) => c.kind === "remediation").map((c) => c.misconception));
        for (const m of o.misconceptions)
          if (!remediated.has(m.code)) problems.push(`${o.code}: no remediation chunk for ${m.code}`);
        for (const c of o.chunks) {
          unique(c.code);
          if (c.kind === "remediation" && (!c.misconception || !allMisconceptions.has(c.misconception)))
            problems.push(`${c.code}: remediation chunk needs a known misconception`);
          if (!c.body.trim()) problems.push(`${c.code}: empty body`);
        }

        const byRole = (r: string) => o.questions.filter((q) => q.role === r).length;
        if (byRole("diagnostic") < 1) problems.push(`${o.code}: needs ≥1 diagnostic question`);
        if (byRole("practice") < 3) problems.push(`${o.code}: needs ≥3 practice questions`);
        if (byRole("verification") < 2) problems.push(`${o.code}: needs ≥2 verification questions`);

        for (const q of o.questions) {
          unique(q.code);
          if (q.hints.some((h) => !h.trim())) problems.push(`${q.code}: empty hint`);
          if (q.type === "mcq") {
            const correct = q.options.filter((x) => x.correct).length;
            if (correct !== 1) problems.push(`${q.code}: MCQ must have exactly one correct option (has ${correct})`);
            if (new Set(q.options.map((x) => x.label)).size !== q.options.length)
              problems.push(`${q.code}: duplicate option labels`);
            for (const opt of q.options) {
              if (opt.correct && opt.misconception) problems.push(`${q.code}: correct option tagged with misconception`);
              if (opt.misconception && !allMisconceptions.has(opt.misconception))
                problems.push(`${q.code}: unknown misconception ${opt.misconception}`);
            }
          } else {
            if (!Number.isFinite(q.answer)) problems.push(`${q.code}: numeric answer not finite`);
            if (!(q.tolerance > 0 && q.tolerance < 0.1)) problems.push(`${q.code}: tolerance should be in (0, 0.1)`);
            for (const e of q.commonErrors ?? []) {
              if (!allMisconceptions.has(e.misconception))
                problems.push(`${q.code}: unknown misconception ${e.misconception}`);
              if (Math.abs(e.value - q.answer) <= Math.abs(q.answer) * q.tolerance)
                problems.push(`${q.code}: common error ${e.value} overlaps the correct answer`);
            }
          }
        }
      }
    }
  }
  return problems;
}
