/**
 * Curriculum content format. Content lives in Git, is versioned, and is seeded into Neon.
 * Every item carries a review status: nothing here is "reviewed" until a qualified
 * ZIMSEC O-Level teacher has signed it off.
 *
 * Body markup (kept deliberately small so it renders on PWA and WhatsApp):
 *   - blank line separates paragraphs
 *   - lines starting with "- " form a list
 *   - **bold**
 *   - $...$ inline maths (KaTeX on the PWA, plain text on WhatsApp)
 */

export type ReviewStatus = "draft" | "in_review" | "reviewed";

export type ChunkKind =
  | "explanation"
  | "alt_explanation"
  | "worked_example"
  | "local_example"
  | "summary"
  | "remediation";

export interface ChunkDef {
  code: string;
  kind: ChunkKind;
  title: string;
  body: string;
  /** for remediation chunks */
  misconception?: string;
}

export interface MisconceptionDef {
  code: string;
  label: string;
  description: string;
}

interface QuestionBase {
  code: string;
  role: "diagnostic" | "practice" | "verification";
  difficulty: 1 | 2 | 3 | 4 | 5;
  stem: string;
  hints: [string, string];
  solution: string;
}

export interface McqDef extends QuestionBase {
  type: "mcq";
  options: { label: string; body: string; correct?: boolean; misconception?: string }[];
}

export interface NumericDef extends QuestionBase {
  type: "numeric";
  answer: number;
  tolerance: number;
  unit: string;
  commonErrors?: { value: number; misconception: string }[];
}

export type QuestionDef = McqDef | NumericDef;

export interface ObjectiveDef {
  code: string;
  shortLabel: string;
  statement: string;
  misconceptions: MisconceptionDef[];
  chunks: ChunkDef[];
  questions: QuestionDef[];
}

export interface TopicDef {
  code: string;
  slug: string;
  title: string;
  summary: string;
  formLevel: number;
  parentCode?: string;
  status: "available" | "planned";
  reviewStatus: ReviewStatus;
  prerequisiteCodes: string[];
  objectives: ObjectiveDef[];
}

export interface SubjectDef {
  code: string;
  slug: string;
  name: string;
  description: string;
  curriculumVersion: string;
  topics: TopicDef[];
}
