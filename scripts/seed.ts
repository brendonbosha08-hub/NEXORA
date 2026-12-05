/**
 * Idempotent curriculum seeder: upserts subjects, topics, objectives, misconceptions,
 * content and questions by their stable `code`. Never deletes learner evidence.
 * When a question's stem/key changes, its `version` is bumped so old answers stay
 * tied to the version they were scored against.
 */
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, eq, sql } from "drizzle-orm";
import * as s from "../src/server/db/schema";
import { catalog } from "../content/catalog";
import { validateCatalog } from "../content/validate";

/** JSON with sorted keys — Postgres jsonb does not preserve key order. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v as object)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return JSON.stringify(v ?? null);
}

async function main() {
  const problems = validateCatalog(catalog);
  if (problems.length) {
    console.error("[seed] Content validation failed:\n- " + problems.join("\n- "));
    process.exit(1);
  }
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) {
    console.log("[seed] No database URL set — skipping seed.");
    return;
  }
  const pool = new Pool({ connectionString: url, max: 1 });
  const db = drizzle(pool, { schema: s });

  try {
    await db.transaction(async (tx) => {
      for (const [si, subj] of catalog.entries()) {
        const [subject] = await tx
          .insert(s.subjects)
          .values({ code: subj.code, slug: subj.slug, name: subj.name, description: subj.description, sortOrder: si })
          .onConflictDoUpdate({
            target: s.subjects.code,
            set: { slug: subj.slug, name: subj.name, description: subj.description, sortOrder: si },
          })
          .returning();

        const [cv] = await tx
          .insert(s.curriculumVersions)
          .values({ subjectId: subject.id, version: subj.curriculumVersion })
          .onConflictDoUpdate({
            target: [s.curriculumVersions.subjectId, s.curriculumVersions.version],
            set: { status: "pilot" },
          })
          .returning();

        for (const [ti, t] of subj.topics.entries()) {
          const topicValues = {
            code: t.code,
            curriculumVersionId: cv.id,
            subjectId: subject.id,
            parentCode: t.parentCode ?? null,
            slug: t.slug,
            title: t.title,
            summary: t.summary,
            formLevel: t.formLevel,
            status: t.status,
            reviewStatus: t.reviewStatus,
            prerequisiteCodes: t.prerequisiteCodes,
            sortOrder: ti,
          };
          const [topic] = await tx
            .insert(s.topics)
            .values(topicValues)
            .onConflictDoUpdate({ target: s.topics.code, set: topicValues })
            .returning();

          // objectives + misconceptions first, so cross-objective misconception references resolve
          const objectiveIds = new Map<string, string>();
          for (const [oi, o] of t.objectives.entries()) {
            const values = {
              code: o.code,
              topicId: topic.id,
              statement: o.statement,
              shortLabel: o.shortLabel,
              sortOrder: oi,
            };
            const [obj] = await tx
              .insert(s.learningObjectives)
              .values(values)
              .onConflictDoUpdate({ target: s.learningObjectives.code, set: values })
              .returning();
            objectiveIds.set(o.code, obj.id);
            for (const m of o.misconceptions) {
              const mv = { code: m.code, objectiveId: obj.id, label: m.label, description: m.description };
              await tx
                .insert(s.misconceptions)
                .values(mv)
                .onConflictDoUpdate({ target: s.misconceptions.code, set: mv });
            }
          }
          const miscRows = await tx.select({ id: s.misconceptions.id, code: s.misconceptions.code }).from(s.misconceptions);
          const miscId = (code?: string) => {
            if (!code) return null;
            const row = miscRows.find((r) => r.code === code);
            if (!row) throw new Error(`Unknown misconception ${code}`);
            return row.id;
          };

          for (const o of t.objectives) {
            const objectiveId = objectiveIds.get(o.code)!;
            for (const [ci, c] of o.chunks.entries()) {
              const cvals = {
                code: c.code,
                objectiveId,
                kind: c.kind,
                misconceptionId: miscId(c.misconception),
                title: c.title,
                body: c.body,
                sortOrder: ci,
              };
              await tx
                .insert(s.contentChunks)
                .values(cvals)
                .onConflictDoUpdate({ target: s.contentChunks.code, set: cvals });
            }

            for (const q of o.questions) {
              const numericKey =
                q.type === "numeric"
                  ? { value: q.answer, tolerance: q.tolerance, unit: q.unit, commonErrors: q.commonErrors ?? [] }
                  : null;
              const qvals = {
                code: q.code,
                objectiveId,
                curriculumVersionId: cv.id,
                type: q.type,
                role: q.role,
                stem: q.stem,
                difficulty: q.difficulty,
                numericKey,
                hints: q.hints,
                solution: q.solution,
              };
              const [existing] = await tx.select().from(s.questions).where(eq(s.questions.code, q.code));
              let questionId: string;
              if (!existing) {
                const [row] = await tx.insert(s.questions).values(qvals).returning();
                questionId = row.id;
              } else {
                const changed =
                  existing.stem !== q.stem ||
                  stable(existing.numericKey) !== stable(numericKey) ||
                  existing.type !== q.type;
                await tx
                  .update(s.questions)
                  .set({ ...qvals, version: changed ? sql`${s.questions.version} + 1` : existing.version })
                  .where(eq(s.questions.id, existing.id));
                questionId = existing.id;
              }
              if (q.type === "mcq") {
                for (const opt of q.options) {
                  const ov = {
                    questionId,
                    label: opt.label,
                    body: opt.body,
                    isCorrect: !!opt.correct,
                    misconceptionId: miscId(opt.misconception),
                  };
                  await tx
                    .insert(s.questionOptions)
                    .values(ov)
                    .onConflictDoUpdate({
                      target: [s.questionOptions.questionId, s.questionOptions.label],
                      set: ov,
                    });
                }
                // remove options no longer present (only if never answered)
                const labels = q.options.map((o) => o.label);
                const current = await tx
                  .select()
                  .from(s.questionOptions)
                  .where(eq(s.questionOptions.questionId, questionId));
                for (const c of current) {
                  if (!labels.includes(c.label)) {
                    const used = await tx
                      .select({ id: s.assessmentAnswers.id })
                      .from(s.assessmentAnswers)
                      .where(and(eq(s.assessmentAnswers.selectedOptionId, c.id)))
                      .limit(1);
                    if (!used.length) await tx.delete(s.questionOptions).where(eq(s.questionOptions.id, c.id));
                  }
                }
              }
            }
          }
        }
      }
    });
    console.log("[seed] Curriculum seeded.");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});
