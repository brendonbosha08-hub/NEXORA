import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  real,
  uniqueIndex,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const created = () => ts("created_at").notNull().defaultNow();

/* ───────────────────────── Identity ───────────────────────── */

export const roleEnum = pgEnum("role", ["learner", "teacher", "admin"]);
export const languageEnum = pgEnum("language", ["en", "sn", "nd"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("learner"),
  /** standard | demo (one-tap expo demo, deleted after 24h) | simulated (sample-class learner driven through the real engine) */
  accountKind: text("account_kind").notNull().default("standard"),
  createdAt: created(),
  deletedAt: ts("deleted_at"),
});

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: ts("expires_at").notNull(),
    userAgent: text("user_agent"),
    createdAt: created(),
  },
  (t) => [index("auth_sessions_user_idx").on(t.userId)],
);

export const learnerProfiles = pgTable("learner_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  level: text("level").notNull().default("O_LEVEL"),
  form: integer("form"),
  preferredLanguage: languageEnum("preferred_language").notNull().default("en"),
  ageBand: text("age_band").notNull(), // "13-15" | "16-17" | "18+"
  goals: jsonb("goals").$type<string[]>().notNull().default([]),
  confidence: jsonb("confidence").$type<Record<string, number>>().notNull().default({}),
  studyPreference: text("study_preference"),
  onboardingCompletedAt: ts("onboarding_completed_at"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const consentRecords = pgTable("consent_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  consentType: text("consent_type").notNull(), // terms | privacy | guardian
  version: text("version").notNull(),
  granted: boolean("granted").notNull(),
  grantedBy: text("granted_by").notNull(), // self | guardian
  guardianName: text("guardian_name"),
  createdAt: created(),
});

/* ───────────────────────── Curriculum ───────────────────────── */

export const reviewStatusEnum = pgEnum("review_status", ["draft", "in_review", "reviewed"]);
export const topicStatusEnum = pgEnum("topic_status", ["available", "planned"]);

export const subjects = pgTable("subjects", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const curriculumVersions = pgTable(
  "curriculum_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id),
    version: text("version").notNull(),
    status: text("status").notNull().default("pilot"),
    createdAt: created(),
  },
  (t) => [uniqueIndex("curriculum_versions_subject_version").on(t.subjectId, t.version)],
);

export const topics = pgTable("topics", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  curriculumVersionId: uuid("curriculum_version_id")
    .notNull()
    .references(() => curriculumVersions.id),
  subjectId: uuid("subject_id")
    .notNull()
    .references(() => subjects.id),
  parentCode: text("parent_code"),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  formLevel: integer("form_level"),
  status: topicStatusEnum("status").notNull().default("planned"),
  reviewStatus: reviewStatusEnum("review_status").notNull().default("draft"),
  prerequisiteCodes: jsonb("prerequisite_codes").$type<string[]>().notNull().default([]),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const learningObjectives = pgTable("learning_objectives", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  topicId: uuid("topic_id")
    .notNull()
    .references(() => topics.id),
  statement: text("statement").notNull(),
  shortLabel: text("short_label").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const misconceptions = pgTable("misconceptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  objectiveId: uuid("objective_id")
    .notNull()
    .references(() => learningObjectives.id),
  label: text("label").notNull(),
  description: text("description").notNull(),
  reviewStatus: reviewStatusEnum("review_status").notNull().default("draft"),
});

export const contentChunks = pgTable("content_chunks", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  objectiveId: uuid("objective_id")
    .notNull()
    .references(() => learningObjectives.id),
  // explanation | alt_explanation | worked_example | local_example | summary | remediation
  kind: text("kind").notNull(),
  misconceptionId: uuid("misconception_id").references(() => misconceptions.id),
  language: languageEnum("language").notNull().default("en"),
  title: text("title").notNull(),
  body: text("body").notNull(),
  reviewStatus: reviewStatusEnum("review_status").notNull().default("draft"),
  version: integer("version").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const questionTypeEnum = pgEnum("question_type", ["mcq", "numeric"]);
export const questionRoleEnum = pgEnum("question_role", ["diagnostic", "practice", "verification"]);

export type NumericKey = {
  value: number;
  /** relative tolerance, e.g. 0.01 = 1% */
  tolerance: number;
  unit: string;
  /** deterministic misconception detection for common wrong values */
  commonErrors?: { value: number; misconception: string }[];
};

export const questions = pgTable("questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  objectiveId: uuid("objective_id")
    .notNull()
    .references(() => learningObjectives.id),
  curriculumVersionId: uuid("curriculum_version_id")
    .notNull()
    .references(() => curriculumVersions.id),
  type: questionTypeEnum("type").notNull(),
  role: questionRoleEnum("role").notNull(),
  stem: text("stem").notNull(),
  difficulty: integer("difficulty").notNull(),
  numericKey: jsonb("numeric_key").$type<NumericKey>(),
  hints: jsonb("hints").$type<string[]>().notNull().default([]),
  solution: text("solution").notNull(),
  reviewStatus: reviewStatusEnum("review_status").notNull().default("draft"),
  version: integer("version").notNull().default(1),
});

export const questionOptions = pgTable(
  "question_options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    label: text("label").notNull(), // A, B, C, D
    body: text("body").notNull(),
    isCorrect: boolean("is_correct").notNull().default(false),
    misconceptionId: uuid("misconception_id").references(() => misconceptions.id),
  },
  (t) => [uniqueIndex("question_options_q_label").on(t.questionId, t.label)],
);

/* ───────────────────────── Learning sessions ───────────────────────── */

export const sessionStateEnum = pgEnum("session_state", [
  "diagnosing",
  "teaching",
  "practising",
  "remediating",
  "verifying",
  "completed",
  "abandoned",
]);
export const channelEnum = pgEnum("channel", ["pwa", "whatsapp"]);

export type SessionData = {
  mode: "topic" | "revision";
  diagnosticQueue: string[]; // question ids remaining
  objectiveQueue: string[]; // objective ids still to work on, in order
  focusObjectiveId?: string;
  currentQuestionId?: string;
  hintsShown: number;
  /** id of the answer whose feedback is currently displayed */
  pendingFeedbackAnswerId?: string;
  /** chunk ids to display in the current teaching/remediation step */
  teachingChunkIds: string[];
  teachingReason?: string;
  seenQuestionIds: string[];
};

export const learningSessions = pgTable(
  "learning_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => topics.id),
    state: sessionStateEnum("state").notNull(),
    data: jsonb("data").$type<SessionData>().notNull(),
    startedChannel: channelEnum("started_channel").notNull().default("pwa"),
    lastChannel: channelEnum("last_channel").notNull().default("pwa"),
    version: integer("version").notNull().default(0), // optimistic concurrency
    startedAt: created(),
    lastActivityAt: ts("last_activity_at").notNull().defaultNow(),
    completedAt: ts("completed_at"),
  },
  (t) => [index("learning_sessions_learner_idx").on(t.learnerId, t.lastActivityAt)],
);

/** Records why the engine chose the next teaching step (Adaptive Pathway evidence). */
export const lessonPlans = pgTable("lesson_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => learningSessions.id, { onDelete: "cascade" }),
  objectiveId: uuid("objective_id")
    .notNull()
    .references(() => learningObjectives.id),
  strategy: text("strategy").notNull(), // full_lesson | fast_track | remediation | alt_explanation
  chunkIds: jsonb("chunk_ids").$type<string[]>().notNull(),
  reason: text("reason").notNull(),
  createdBy: text("created_by").notNull().default("rules"),
  createdAt: created(),
});

/* ───────────────────────── Assessment evidence ───────────────────────── */

export const answerPhaseEnum = pgEnum("answer_phase", ["diagnostic", "practice", "verification"]);

export const assessmentAnswers = pgTable(
  "assessment_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => learningSessions.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id),
    objectiveId: uuid("objective_id")
      .notNull()
      .references(() => learningObjectives.id),
    curriculumVersionId: uuid("curriculum_version_id")
      .notNull()
      .references(() => curriculumVersions.id),
    questionVersion: integer("question_version").notNull(),
    phase: answerPhaseEnum("phase").notNull(),
    channel: channelEnum("channel").notNull(),
    rawAnswer: text("raw_answer").notNull(),
    selectedOptionId: uuid("selected_option_id").references(() => questionOptions.id),
    isCorrect: boolean("is_correct").notNull(),
    misconceptionId: uuid("misconception_id").references(() => misconceptions.id),
    scoringMethod: text("scoring_method").notNull().default("deterministic"),
    hintsUsed: integer("hints_used").notNull().default(0),
    independent: boolean("independent").notNull(),
    difficulty: integer("difficulty").notNull(),
    clientAnswerId: text("client_answer_id").notNull(),
    createdAt: created(),
  },
  (t) => [
    uniqueIndex("assessment_answers_client_id").on(t.learnerId, t.clientAnswerId),
    index("assessment_answers_learner_obj_idx").on(t.learnerId, t.objectiveId, t.createdAt),
  ],
);

export const misconceptionEvidence = pgTable(
  "misconception_evidence",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    misconceptionId: uuid("misconception_id")
      .notNull()
      .references(() => misconceptions.id),
    answerId: uuid("answer_id")
      .notNull()
      .references(() => assessmentAnswers.id, { onDelete: "cascade" }),
    source: text("source").notNull(), // distractor | common_error | ai_classified
    confidence: real("confidence").notNull(),
    createdAt: created(),
  },
  (t) => [index("misconception_evidence_learner_idx").on(t.learnerId)],
);

/* ───────────────────────── Mastery ───────────────────────── */

export const masteryStateEnum = pgEnum("mastery_state", [
  "not_started",
  "diagnosing",
  "learning",
  "practising",
  "provisional",
  "verified",
  "revision_due",
]);

export const masteryRecords = pgTable(
  "mastery_records",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    objectiveId: uuid("objective_id")
      .notNull()
      .references(() => learningObjectives.id),
    state: masteryStateEnum("state").notNull(),
    score: real("score").notNull().default(0),
    evidenceCount: integer("evidence_count").notNull().default(0),
    activeMisconceptionIds: jsonb("active_misconception_ids").$type<string[]>().notNull().default([]),
    verifiedAt: ts("verified_at"),
    reviewStage: integer("review_stage").notNull().default(0),
    nextReviewAt: ts("next_review_at"),
    rulesVersion: text("rules_version").notNull(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.learnerId, t.objectiveId] })],
);

export const masteryEvents = pgTable(
  "mastery_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    objectiveId: uuid("objective_id")
      .notNull()
      .references(() => learningObjectives.id),
    fromState: masteryStateEnum("from_state").notNull(),
    toState: masteryStateEnum("to_state").notNull(),
    scoreBefore: real("score_before").notNull(),
    scoreAfter: real("score_after").notNull(),
    reason: text("reason").notNull(),
    evidenceAnswerIds: jsonb("evidence_answer_ids").$type<string[]>().notNull(),
    rulesVersion: text("rules_version").notNull(),
    createdAt: created(),
  },
  (t) => [index("mastery_events_learner_idx").on(t.learnerId, t.createdAt)],
);

/* ───────────────────────── Operations ───────────────────────── */

export const auditEvents = pgTable("audit_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorUserId: uuid("actor_user_id"),
  action: text("action").notNull(),
  entity: text("entity"),
  entityId: text("entity_id"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: created(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  windowStart: ts("window_start").notNull(),
  count: integer("count").notNull(),
});

/* ───────────────────────── Channels (WhatsApp) ───────────────────────── */

/**
 * Links a NEXORA learner to a WhatsApp identity. Only keyed HMACs of the WhatsApp identifiers are
 * stored (business-scoped user ID and, when WhatsApp provides it, the phone number) — never the raw
 * number. One learner ↔ one WhatsApp identity.
 */
export const channelLinks = pgTable("channel_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  channel: text("channel").notNull().default("whatsapp"),
  bsuidHash: text("bsuid_hash").unique(),
  phoneHash: text("phone_hash").unique(),
  linkedAt: created(),
  lastInboundAt: ts("last_inbound_at"),
});

/** One-time codes a signed-in learner creates in Settings and sends to NEXORA on WhatsApp. */
export const channelLinkCodes = pgTable(
  "channel_link_codes",
  {
    codeHash: text("code_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    usedAt: ts("used_at"),
    createdAt: created(),
  },
  (t) => [index("channel_link_codes_user_idx").on(t.userId)],
);

/** Inbound provider events, deduplicated by the provider's own id (webhooks are retried for days). */
export const integrationEvents = pgTable(
  "integration_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull(),
    eventId: text("event_id").notNull(),
    kind: text("kind").notNull(),
    status: text("status").notNull().default("received"), // received | processed | ignored | failed
    detail: text("detail"),
    receivedAt: created(),
    processedAt: ts("processed_at"),
  },
  (t) => [uniqueIndex("integration_events_provider_event").on(t.provider, t.eventId)],
);

/* ───────────────────────── Classes (teacher view) ───────────────────────── */

/** A teacher's class. Learners join with a short code; teachers see aggregated evidence for members. */
export const classes = pgTable("classes", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  joinCode: text("join_code").notNull().unique(),
  /** the shared expo sample class (simulated learners + demo learners) */
  isSample: boolean("is_sample").notNull().default(false),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
});

export const classTeachers = pgTable(
  "class_teachers",
  {
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: created(),
  },
  (t) => [primaryKey({ columns: [t.classId, t.teacherId] }), index("class_teachers_teacher_idx").on(t.teacherId)],
);

export const classMembers = pgTable(
  "class_members",
  {
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: created(),
  },
  (t) => [primaryKey({ columns: [t.classId, t.learnerId] }), index("class_members_learner_idx").on(t.learnerId)],
);

/* ───────────────────────── Content quality ───────────────────────── */

/**
 * A learner's report that a question looks wrong (the blueprint's correction pathway). Reviewers see
 * the question and the reason; the reporter is kept only so one learner can't report a question twice,
 * and becomes null if they delete their account.
 */
export const questionReports = pgTable(
  "question_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    questionVersion: integer("question_version").notNull(),
    reporterId: uuid("reporter_id").references(() => users.id, { onDelete: "set null" }),
    /** wrong_answer | unclear | typo | other */
    reason: text("reason").notNull(),
    note: text("note"),
    channel: channelEnum("channel").notNull().default("pwa"),
    /** open | fixed | not_a_problem */
    status: text("status").notNull().default("open"),
    createdAt: created(),
    resolvedAt: ts("resolved_at"),
  },
  (t) => [uniqueIndex("question_reports_once").on(t.questionId, t.reporterId), index("question_reports_status_idx").on(t.status, t.createdAt)],
);

/**
 * Messages NEXORA sent through a provider and their delivery receipts (sent → delivered → read, or
 * failed). Holds no recipient and no text: only the provider's message id, why it was sent and how
 * far it got, so failed deliveries can be seen and counted.
 */
export const outboundMessages = pgTable(
  "outbound_messages",
  {
    providerMessageId: text("provider_message_id").primaryKey(),
    provider: text("provider").notNull(),
    messageKey: text("message_key"),
    purpose: text("purpose"),
    /** accepted (by the API) | sent | delivered | read | failed */
    status: text("status").notNull().default("accepted"),
    /** accepted 0 < sent 1 < delivered 2 < read 3 < failed 4: receipts arrive out of order and never move backwards */
    statusRank: integer("status_rank").notNull().default(0),
    errorCode: integer("error_code"),
    errorTitle: text("error_title"),
    createdAt: created(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("outbound_messages_status_idx").on(t.status, t.createdAt)],
);

/* ───────────────────────── Study reminders (opt-in) ───────────────────────── */

/** A learner's reminder choice. No row (or enabled=false) means no reminders: they are strictly opt-in. */
export const reminderPreferences = pgTable("reminder_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(false),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** Browser push subscriptions (one per device the learner turned reminders on from). */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: created(),
    lastSentAt: ts("last_sent_at"),
  },
  (t) => [index("push_subscriptions_user_idx").on(t.userId)],
);
