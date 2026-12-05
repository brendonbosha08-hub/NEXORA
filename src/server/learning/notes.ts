import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db/client";
import { contentChunks, learningObjectives, questions, subjects, topics } from "@/server/db/schema";

/**
 * Study notes for one topic, built only from curriculum content (no learner data), so the page can
 * safely be saved on a shared device for offline reading. Includes worked practice questions with
 * their solutions — never the diagnostic or verification questions used as evidence.
 */
export async function getTopicNotes(slug: string) {
  const [topic] = await db.select().from(topics).where(and(eq(topics.slug, slug), eq(topics.status, "available")));
  if (!topic) return null;
  const [subject] = await db.select().from(subjects).where(eq(subjects.id, topic.subjectId));
  const objs = await db.select().from(learningObjectives).where(eq(learningObjectives.topicId, topic.id)).orderBy(asc(learningObjectives.sortOrder));
  const ids = objs.map((o) => o.id);
  const chunks = await db
    .select()
    .from(contentChunks)
    .where(and(inArray(contentChunks.objectiveId, ids), inArray(contentChunks.kind, ["explanation", "local_example", "worked_example", "alt_explanation", "summary"])))
    .orderBy(asc(contentChunks.sortOrder));
  const practice = await db
    .select({ objectiveId: questions.objectiveId, stem: questions.stem, solution: questions.solution, difficulty: questions.difficulty })
    .from(questions)
    .where(and(inArray(questions.objectiveId, ids), eq(questions.role, "practice")))
    .orderBy(asc(questions.difficulty));
  return {
    topic: { slug: topic.slug, title: topic.title, summary: topic.summary, reviewStatus: topic.reviewStatus },
    subject: { name: subject.name, slug: subject.slug },
    objectives: objs.map((o) => ({
      id: o.id,
      label: o.shortLabel,
      statement: o.statement,
      chunks: chunks.filter((c) => c.objectiveId === o.id).map((c) => ({ kind: c.kind, title: c.title, body: c.body })),
      examples: practice.filter((q) => q.objectiveId === o.id).slice(0, 2),
    })),
  };
}

export async function listNoteTopics() {
  return db
    .select({ slug: topics.slug, title: topics.title, subject: subjects.name })
    .from(topics)
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .where(eq(topics.status, "available"))
    .orderBy(asc(subjects.sortOrder), asc(topics.sortOrder));
}
