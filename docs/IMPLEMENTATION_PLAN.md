# NEXORA — Technical Implementation Plan (v0.1, for approval)

> Source of truth: *NEXORA Product & Technical Blueprint 2026 (FINAL)*.
> Status: **plan only — nothing below is implemented** except the empty Next.js scaffold.

---

## 0. Repository state (inspected 2026-12-05)

| Item | State |
|---|---|
| Repo | `brendonbosha08-hub/NEXORA`, private, was empty |
| Local commit (not pushed) | `247eaa3` — Next.js 16.5 scaffold (App Router, TS, Tailwind v4, `src/`), `@neondatabase/serverless`, `src/lib/db.ts`, `/api/health` |
| Next config | `cacheComponents: true` (route-segment `dynamic` is not allowed; use `connection()` / `"use cache"`), Turbopack |
| Build / lint | pass |
| Vercel | account connected (7 existing projects, no `nexora` project yet) |
| Neon | not provisioned |
| CAIMEX / Meta | no credentials; `api.caimex.ai` and `graph.facebook.com` are **not reachable from this cloud dev container** (network policy) |

Blueprint notes: printed pages 6 and 8 are absent from the PDF (numbering jumps 5→7→9). The “Final product position” box on the last page is dark-on-dark and unreadable. Please confirm nothing material was on those pages.

---

## 1. Understanding of NEXORA

NEXORA is a **curriculum-structured learning system** for ZIMSEC O-Level learners (Forms 3–4), starting with Mathematics and Physics. It is **not a chatbot**. Its core is a deterministic learning loop:

**Diagnose → Plan → Teach → Practise → Identify misconception → Adapt → Verify → Update mastery**

Every step produces auditable evidence, stored in Neon.

- **The AI (via CAIMEX) is a component, not the authority.** It writes explanations, hints, examples and feedback, and proposes misconception hypotheses. All of it is grounded in reviewed curriculum content and returned as validated structured JSON. **Mastery, scoring and account actions are decided by NEXORA's own deterministic rules.**
- **One learner record, two channels.** The PWA (primary workspace) and WhatsApp (conversational doorway) are thin adapters over the same application services, curriculum, sessions and evidence. A learner can start in one channel and resume in the other.
- **Zimbabwean context.** Local examples, English baseline with Shona/Ndebele as reviewed additions, low-end Android and weak-network awareness, and offline access to saved material. Live AI is never implied to work offline.
- **Safety is a launch requirement.** Learners are minors. That means consent, data minimisation, age-appropriate boundaries, server-side secrets, verified webhooks and audit logs.
- **Expo success test:** a struggling learner is diagnosed on Newton's Second Law, taught, has a misconception detected with the next step adapted, is independently verified, and sees mastery change with its evidence. They then continue the same session on WhatsApp and back on the PWA. Judges are shown the DB records and the CAIMEX request path.

Visual direction to preserve is **NEXORA Intelligence**:
- Midnight navy and deep-blue surfaces, indigo/cyan highlights, warm gold for primary actions.
- Clean high-legibility sans-serif with strong hierarchy and restrained glow.
- Large tap targets and a low-motion option.
- Bottom nav on mobile, sidebar on desktop.
- Zimbabwe flag-ribbon accent.
- The tutor is one workspace inside a learning product, not a chat clone.

---

## 2. Proposed architecture

```
            ┌──────────────── PWA (Next.js App Router, RSC + client islands) ───────────────┐
            │  pages · design system · service worker · IndexedDB (saved lessons, outbox)   │
            └───────────────┬───────────────────────────────────────────────────────────────┘
                            │ server actions / route handlers (typed with zod)
 Meta Cloud API ──webhook──►│  src/app/api/whatsapp/webhook  (verify sig → persist event → 200 → after())
            ▲               ▼
            │   ┌──────────────────── Application services (src/server/*) ────────────────────┐
            │   │ auth · learners · curriculum · tutoring orchestrator (state machine) ·      │
            │   │ assessment/scoring · misconception · mastery rules · revision scheduler ·   │
            │   │ channel adapters (pwa, whatsapp) · audit · rate limit                       │
            │   └──────┬──────────────────────────────┬────────────────────────────────────────┘
            │          │                              │
            │   ┌──────▼──────┐               ┌───────▼────────┐
            └───┤ WhatsApp    │               │ AI layer       │──► CAIMEX (OpenAI-compatible,
                │ sender      │               │ client·schemas │     https://api.caimex.ai/v1)
                └─────────────┘               │ tools·retrieval│     chat · structured · tools ·
                                              │ safety         │     embeddings · rerank
                                              └───────┬────────┘
                                                      ▼
                         Neon PostgreSQL (+pgvector) — single source of truth
                         branches: production · development · per-preview
Vercel: hosting, env vars (secrets), Cron (revision reminders, webhook retry sweeper), logs
```

### Key decisions (recommendations, for approval)

| # | Decision | Recommendation | Why |
|---|---|---|---|
| A1 | ORM | **Drizzle ORM** + `drizzle-kit` migrations on the Neon serverless driver | SQL-first and light. Native Neon HTTP/WebSocket drivers and pgvector support, with no binary engine or cold-start cost. The blueprint allows either. |
| A2 | Auth | **Better Auth** (Drizzle adapter), username/email + password, server sessions in Postgres | Many learners may not have email, so a username login is supported. Cookie sessions with expiry, rate limiting and roles are built in, all inside our DB with no third-party identity store. |
| A3 | Tutor control | **Server-owned state machine** per learning session. The LLM fills in content for the current step only. | Matches "mastery is not a chatbot opinion" and makes behaviour testable. |
| A4 | AI calls | OpenAI SDK with `baseURL=https://api.caimex.ai/v1`, `zod` schemas, JSON-schema structured output, one retry, then a safe fallback | Typed boundary. Malformed output is never saved as evidence. |
| A5 | Model tools | Read-only, allow-listed tools (`fetch_topic`, `get_learner_context`, `get_misconception_catalogue`, `create_practice_set` → returns IDs from reviewed bank). **No tool writes mastery, consent or account data.** | Blueprint rule. |
| A6 | Retrieval | `pgvector` in Neon over reviewed `content_chunks`; CAIMEX embeddings; rerank after retrieval works | Single DB, curriculum-grounded |
| A7 | WhatsApp processing | Verify `X-Hub-Signature-256` → insert `webhook_events` (unique on provider message id) → return 200 → process in `after()`; Vercel Cron sweeper retries unprocessed events | Fast ack, idempotent, durable |
| A8 | Offline | Hand-written service worker (per Next.js PWA guide): cache the app shell plus explicitly "saved" lessons in IndexedDB; outbox for unsent answers, synced on reconnect (server is still canonical) | Turbopack-compatible. Honest offline scope. |
| A9 | i18n | Typed UI dictionaries (en/sn/nd). Content translations are separate, versioned, carry `review_status`, and fall back to English. | Shona/Ndebele quality-checked per topic |
| A10 | Maths rendering | KaTeX in the PWA; Unicode/plain text formatter for WhatsApp | Low payload |
| A11 | Rate limiting | Postgres-backed fixed-window counters (per user, per IP, per wa_id) at first; Vercel WAF rules for login and webhook | No extra vendor |
| A12 | Environments | Neon `production`, `development` and per-preview branches via the Vercel integration. Preview deployments never get the production DB URL. | Blueprint requirement |
| A13 | Testing | Vitest (unit/integration against a Neon dev branch or local Postgres), Playwright e2e on mobile viewport, CAIMEX contract tests using recorded fixtures | |

---

## 3. Database design (Neon PostgreSQL)

Conventions:
- `uuid` primary keys (`gen_random_uuid()`), `timestamptz` timestamps.
- `created_at`/`updated_at` everywhere, with soft delete where needed for data controls.
- Enums as Postgres enums.
- Every evidence row references the `curriculum_version_id` it was produced under.

### Identity
- **users**: id, username (unique), email (nullable, unique), display_name, role (`learner|teacher|admin`), status, created_at, deleted_at
- **auth_accounts / auth_sessions / auth_verifications**: Better Auth tables. `auth_sessions` covers the blueprint's `account_sessions`, with expiry, ip_hash and user_agent.
- **learner_profiles** (1:1 users): level (`O_LEVEL`), form (3|4), preferred_language (`en|sn|nd`), goals (jsonb), confidence (per subject jsonb), study_preferences (jsonb), date_of_birth_year (only if consent policy needs age), onboarding_completed_at
- **consent_records**: user_id, consent_type (`terms|privacy|guardian|whatsapp_messaging|revision_reminders`), version, granted (bool), granted_by (`self|guardian`), guardian_contact (nullable), ip_hash, created_at. **Append-only.**

### Curriculum (versioned, reviewed)
- **subjects**: id, code (`MATH`, `PHYS`), name, syllabus_ref
- **curriculum_versions**: id, subject_id, version, status (`draft|reviewed|published|retired`), reviewed_by, published_at
- **topics**: id, curriculum_version_id, parent_topic_id, slug, title, order, form_level
- **learning_objectives**: id, topic_id, code, statement, difficulty_band
- **prerequisites**: objective_id → requires_objective_id
- **content_chunks**: id, objective_id, kind (`explanation|worked_example|local_example|hint|summary`), language, body_md, review_status, embedding `vector(N)`, version
- **content_translations** is folded into `content_chunks` through `language` + `source_chunk_id`.

### Assessment
- **questions**: id, objective_id, curriculum_version_id, type (`mcq|numeric|short_text|multi_step`), stem_md, difficulty (1–5), answer_key (jsonb: value, tolerance, units, accepted forms), rubric (jsonb), is_verification_eligible, review_status
- **question_options**: id, question_id, label, body_md, is_correct, **misconception_id** (nullable, so a distractor maps to a known misconception)
- **assessment_runs**: id, learner_id, kind (`diagnostic|topic_quiz|practice|verification|revision`), topic_id, session_id, started_at, completed_at, score
- **assessment_answers**: id, run_id, question_id, session_id, objective_id, channel, raw_answer, normalised_answer, is_correct, scoring_method (`deterministic|ai_advisory`), hints_used, time_ms, independent (bool), client_answer_id (**unique, idempotency**), created_at
- **feedback_records**: id, answer_id, feedback_md, misconception_id, source (`rule|ai`), ai_usage_log_id

### Learning sessions
- **learning_sessions**: id, learner_id, topic_id, objective_id, state (`diagnosing|planning|teaching|practising|remediating|verifying|completed|abandoned`), state_data (jsonb, validated), started_channel, last_channel, last_activity_at. Shared across channels.
- **session_messages**: id, session_id, channel (`pwa|whatsapp`), role (`learner|tutor|system`), content, structured (jsonb), provider_message_id, created_at
- **lesson_plans**: id, session_id, objective_id, explanation_style, example_ids, difficulty, reason (text), created_by (`rules|ai_suggested_validated`)
- **learner_attempts**: practice attempts outside formal runs. The plan is to unify these with `assessment_answers` (`kind=practice`) to avoid two evidence tables.

### Learning intelligence
- **misconceptions**: id, objective_id, code (e.g. `PHYS.N2.FORCE_NEEDED_FOR_MOTION`), description, remediation_chunk_ids, review_status
- **misconception_evidence**: id, learner_id, misconception_id, answer_id, source (`distractor|ai_classified`), confidence, status (`suspected|confirmed|resolved`), created_at
- **mastery_records**: learner_id + objective_id (unique), state (`not_started|diagnosing|learning|practising|provisional|verified|revision_due`), score (0–1), evidence_count, last_evidence_at, next_review_at, rules_version
- **mastery_events**: id, learner_id, objective_id, from_state, to_state, score_before/after, reason (jsonb: which rule fired, which answer ids), rules_version, created_at. **Append-only; this is the Mastery Passport.**
- **learning_recommendations**: id, learner_id, kind, target (topic/objective/question set), reason_text, reason_data, status, created_at

### Revision
- **revision_items**: id, learner_id, objective_id, source (`weak_mastery|misconception|saved`), status
- **revision_schedule**: id, item_id, due_at, interval_days, ease
- **revision_attempts**: id, item_id, answer_id, outcome

### Channels
- **whatsapp_accounts**: id, wa_id (E.164), profile_name, first_seen_at, opted_in_at, opted_out_at, last_inbound_at (the customer-service window)
- **channel_links**: id, user_id, channel (`whatsapp`), whatsapp_account_id, linked_at, revoked_at. Unique active link per wa_id and per user.
- **link_codes**: id, user_id, code_hash, expires_at (10 min), used_at, attempts. Single use, hashed.
- **webhook_events**: id, provider, provider_event_id (**unique**), payload (jsonb, minimised), signature_valid, status (`received|processed|failed`), attempts, error, received_at, processed_at
- **notification_preferences**: user_id, channel, revision_reminders (bool), quiet_hours, max_per_week

### Operations
- **ai_usage_logs**: id, user_id (nullable), session_id, purpose, model, prompt_tokens, completion_tokens, latency_ms, cost_estimate, status, error_code, schema_valid, created_at. No raw learner text by default.
- **safety_events**: id, user_id, session_id, channel, category, action_taken, details (minimised), reviewed_at
- **audit_events**: id, actor_user_id, action, entity, entity_id, metadata, ip_hash, created_at
- **feature_flags**: key, enabled, rules (jsonb)
- **rate_limits**: key, window_start, count

**Mastery rules v1** (deterministic, versioned, thresholds in config, *to be calibrated with teachers*). Per objective:
- `provisional`: ≥3 correct **independent** answers in the last 4, with no hints, at least 1 at difficulty ≥3, and no active `confirmed` misconception.
- `verified`: `provisional`, then a fresh, verification-eligible question answered correctly in a later session or ≥24 h later.
- `revision_due`: driven by a spaced schedule (1, 3, 7, 14, 30 days); a failed review demotes to `practising`.
- Hint use and AI-advisory scoring reduce an answer's weight.
- Every transition writes a `mastery_event` with the rule and answer IDs, which gives an explainable "why".

---

## 4. Folder structure

```
nexora/
├─ content/                      # versioned, reviewed curriculum (source → seeded into DB)
│  ├─ physics/v1/newtons-second-law/{topic.yaml, objectives.yaml, chunks/*.md, questions.yaml, misconceptions.yaml}
│  └─ mathematics/v1/...
├─ docs/                         # plan, ADRs, API contracts, demo script, known limitations
├─ drizzle/                      # generated SQL migrations
├─ public/                       # manifest icons, sw.js, offline.html
├─ scripts/                      # seed, content import/validate, embed, demo-reset
├─ src/
│  ├─ app/
│  │  ├─ (marketing)/page.tsx            # 1 Landing
│  │  ├─ (auth)/register, sign-in        # 2 Registration
│  │  ├─ (app)/                          # authenticated shell: sidebar / bottom nav
│  │  │  ├─ onboarding/                  # 3
│  │  │  ├─ dashboard/                   # 4
│  │  │  ├─ subjects/                    # 5
│  │  │  ├─ subjects/[subject]/topics/   # 6 Topic explorer
│  │  │  ├─ learn/[sessionId]/           # 7 Tutoring workspace
│  │  │  ├─ assess/[runId]/              # 8 Assessment
│  │  │  ├─ progress/                    # 9 Analytics & Mastery Passport
│  │  │  ├─ revision/                    # 10
│  │  │  ├─ profile/                     # 11 Learning profile
│  │  │  └─ settings/ (+ whatsapp link)  # 12
│  │  ├─ api/whatsapp/webhook/route.ts
│  │  ├─ api/cron/{revision-reminders,webhook-sweeper}/route.ts
│  │  ├─ api/health/route.ts
│  │  └─ manifest.ts
│  ├─ components/
│  │  ├─ ui/            # design-system primitives (Button, Card, Badge, Progress, Sheet, Tabs, Toast…)
│  │  ├─ layout/        # AppShell, Sidebar, BottomNav, LanguageSwitch, OfflineBanner
│  │  └─ learning/      # TopicTree, MasteryBadge, HintLadder, QuestionCard, WorkedExample, MathText, EvidenceTimeline
│  ├─ server/
│  │  ├─ auth/          # Better Auth config, session guard, roles
│  │  ├─ db/            # drizzle schema/, client, repositories
│  │  ├─ learning/      # curriculum, orchestrator (state machine), scoring, misconceptions, mastery-rules, revision
│  │  ├─ ai/            # caimex client, prompts/, schemas/, tools/, retrieval, safety, usage logging
│  │  ├─ whatsapp/      # verify, parse, adapter (→ learning services), sender, formatter, linking
│  │  ├─ channels/      # channel-agnostic TutorTurn in/out types
│  │  └─ platform/      # rate-limit, audit, env (zod-validated), errors
│  ├─ i18n/             # en.ts, sn.ts, nd.ts
│  └─ lib/              # client-safe utils only
└─ tests/  unit/ integration/ e2e/ fixtures/caimex/ fixtures/whatsapp/
```

`src/server/**` is marked `import "server-only"`, so secrets can never be bundled into the client.

---

## 5. Implementation sequence (each phase ends with tests and a demo-able exit condition)

| Phase | Scope | Exit condition |
|---|---|---|
| **1 Foundation** | Vercel project + GitHub link; Neon via Marketplace (prod/dev/preview branches); zod-validated env; Drizzle setup + first migration; CI (lint, typecheck, unit tests) on GitHub Actions; ADRs | Preview deploy works; `/api/health` hits the correct Neon branch per environment |
| **2 Design system & PWA shell** | Tokens (NEXORA Intelligence), fonts, primitives, AppShell (sidebar/bottom nav), all 12 routes as designed shells with empty/loading/error/success states, manifest + icons, low-motion, en/sn/nd UI strings | Chrome installability check passes; Playwright snapshot on 360 px and 1280 px; contrast AA |
| **3 Auth, profiles, consent** | Better Auth, registration (min data + consent/guardian flow), onboarding, profile/settings, session expiry, rate limits, audit events | Learner registers, signs in, persists profile in Neon; authz tests pass |
| **4 Curriculum & learning engine (no AI)** | Content format + validator + seeder; **Newton's Second Law** fully authored (objectives, chunks, local examples, questions, misconceptions); topic explorer; deterministic scoring; session state machine; diagnostic → reviewed lesson → practice → verification; mastery rules v1 + events; revision scheduling | **Blueprint first milestone**: one topic taught and assessed without AI, with every answer and mastery event in Neon |
| **5 CAIMEX tutoring** | Server client, prompt templates, structured schemas (TutorTurn, Feedback, MisconceptionHypothesis, SafetyResult), read-only tools, embeddings + pgvector retrieval, safety layer, usage logs and budgets, retry/fallback to reviewed content | Validated AI tutoring turn persisted; CAIMEX outage falls back gracefully |
| **6 Adaptivity & misconception intelligence** | Distractor-based plus AI-classified misconceptions with confidence and follow-up; adaptive explanation/example choice with recorded reason; Mastery Passport UI; recommendations | Next step changes for a documented, visible reason |
| **7 WhatsApp** | Meta app/webhook, signature verify, idempotent events, account linking via one-time code, menu + interactive buttons, shared session resume, opt-in reminders (templates) | Same session continued PWA ↔ WhatsApp ↔ PWA |
| **8 Resilience, security, launch** | Service worker + saved lessons + outbox, security review, accessibility pass, monitoring, Mathematics topic #2, demo seed + reset script + demo script + evidence screenshots | Full acceptance suite green, repeatable demo |

**Critical path:** Meta Business verification and number registration can take days, so **start it now, in parallel**. Curriculum authoring and review is the other long pole.

---

## 6. External accounts, credentials and services

| Service | What is needed | Where it lives |
|---|---|---|
| GitHub | Repo (done) | — |
| Vercel | Project `nexora` linked to repo; Cron enabled; (Pro plan advisable for function duration/cron frequency) | — |
| Neon (via Vercel Marketplace) | Database + branches | `DATABASE_URL` (pooled), `DATABASE_URL_UNPOOLED` (migrations) in Vercel env |
| CAIMEX | **Runtime key** with budget, rate limit and model allow-list (separate from any developer key); confirm model IDs supporting structured output and tool calling, embedding model and dimension, rerank endpoint, pricing, data retention policy | `CAIMEX_API_KEY`, `CAIMEX_BASE_URL`, `CAIMEX_CHAT_MODEL`, `CAIMEX_EMBED_MODEL` (server only) |
| Meta | Business portfolio (verified), WhatsApp Business Account, phone number, app with WhatsApp product, **System User permanent token**, app secret, verify token, approved message templates (reminders, linking) | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WABA_ID` |
| Auth | Random secret | `BETTER_AUTH_SECRET` |
| Cron | Shared secret for cron routes | `CRON_SECRET` |
| Domain (optional) | e.g. `app.nexora.co.zw` as in the concept | Vercel domains |
| Curriculum reviewers | A Maths and a Physics O-Level teacher; Shona and Ndebele reviewers | People, not credentials |

No secret is ever committed, put in a `NEXT_PUBLIC_*` variable, or sent to a WhatsApp message or the browser.

---

## 7. Technical risks and unresolved decisions

**Risks**
1. **CAIMEX unknowns.** Reliability, latency from Zimbabwe, which models support strict JSON-schema output and tool calling, embedding dimensions, pricing and data-retention terms. *Mitigation:* a provider-agnostic AI interface, contract tests, and Phase 4's non-AI path doubling as the outage fallback.
2. **Meta lead time and policy.** Business verification, display-name approval, template approval, 24-hour customer-service window and per-conversation pricing. Serving minors on WhatsApp needs checking against WhatsApp's terms (minimum age 13 in most regions; confirm for Zimbabwe).
3. **Curriculum quality.** Content must be reviewed against the ZIMSEC syllabus. AI must not invent curriculum. Reviewer capacity is the real bottleneck.
4. **Minors and data protection.** Zimbabwe's Cyber and Data Protection Act (2021) treats children's data with extra care, so guardian consent and a privacy notice should be reviewed by someone qualified. *(This is not legal advice.)*
5. **AI accuracy and safety.** Hallucinated physics or maths. *Mitigation:* grounding, deterministic scoring, never letting AI set the score on keyed questions, safety classification and visible uncertainty.
6. **Serverless limits.** Function duration for AI turns and webhook processing (`after()` + sweeper); Neon cold starts. *Mitigation:* pooled connection and a warm-up for the demo.
7. **Offline consistency.** Outbox replay conflicts. *Mitigation:* client-generated idempotent answer IDs; server is canonical.
8. **Next.js 16 changes.** Cache Components, `proxy.ts` replacing `middleware`, Turbopack-only builds. Some PWA libraries are not yet compatible, hence a hand-written service worker.
9. **Expo-day network.** Venue Wi-Fi could fail. *Mitigation:* seeded demo learner, a mobile hotspot, a recorded fallback video and a demo-reset script.

**Decisions I need from you**
1. **Expo date** and whether the target is the full MVP or a polished "one topic end-to-end" demo first.
2. **ORM:** Drizzle (recommended) or Prisma (the blueprint's first suggestion)?
3. **Sign-in method:** username + password (recommended for learners without email)? Is email optional? Is phone OTP wanted later?
4. **Age and consent policy:** collect birth year? Guardian consent required under 16 or 18? Who signs off the privacy notice?
5. **WhatsApp-first users:** the blueprint says linking uses a code generated in the PWA. Should a learner who messages WhatsApp first be able to start learning before creating a PWA account (a provisional account, claimed later), or must they register first? The demo script registers first.
6. **CAIMEX:** do you already have an account and key? Which models (or `caimex/auto`)?
7. **Meta:** do you have a verified Business portfolio and a dedicated phone number? Is any Econet number or partner arrangement involved?
8. **Curriculum:** ZIMSEC syllabus codes and documents to align to, and who reviews Maths, Physics, Shona and Ndebele content? Which Maths topic is second?
9. **Teacher/admin role in MVP:** is a minimal content-review dashboard needed, or are content files reviewed through Git?
10. **Streaming:** should PWA tutor turns stream text? That's nicer UX but more complex alongside validated structured output. I suggest validated, non-streamed turns with a good loading state for the MVP.
11. **Domain:** `app.nexora.co.zw`, or a Vercel subdomain for now?

---

## 8. Acceptance tests (completed product)

Layer key: **U** = unit, **I** = integration (real Neon dev branch), **E** = Playwright e2e (mobile 360 px and desktop), **M** = manual on a real Android device.

**Identity and profile**
1. (E) A new learner registers with the minimum fields, accepts consent (guardian path if under age), and lands on onboarding. User, profile and consent rows exist.
2. (E) Onboarding saves Form, language, goals and confidence. A reload shows the persisted values.
3. (I) Expired or invalid session → redirect to sign-in. A learner can't read another learner's sessions, answers or mastery (authorisation tests on every server action).
4. (I) Login rate limiting triggers after N failures. An audit event is written.
5. (E) Data controls: a learner can view what is stored and request deletion. The account is soft-deleted and its WhatsApp link revoked.

**Curriculum and learning engine**

6. (I) The content validator rejects a question with no key, an orphan objective or a missing review status. The seeder is idempotent.
7. (E) The topic explorer shows prerequisites and objectives for Newton's Second Law, with lesson and practice entry points.
8. (I/E) **Non-AI milestone:** diagnostic → reviewed lesson → practice → verification. Every answer is stored with question, topic, objective, session, channel and timestamp.
9. (U) Scoring: numeric tolerance, unit handling (N, kg, m/s²), equivalent forms. MCQ distractors map to misconceptions.
10. (U) Mastery rules: the transition table covers every state, including hints reducing weight, `provisional` requiring independent answers, `verified` requiring a later fresh question, and demotion on a failed review. Each transition writes a `mastery_event` with its reason.
11. (I) Mastery is recomputable from stored evidence and matches the stored state. Old evidence stays tied to its curriculum version after content changes.

**AI tutoring (CAIMEX)**

12. (I, fixtures) A valid structured TutorTurn is persisted, and its usage log records model, tokens, latency and status.
13. (I) Malformed JSON → one retry → safe fallback to reviewed content. Nothing malformed is stored as evidence.
14. (I) The model requests a non-allow-listed tool, or a write tool → it is rejected and logged.
15. (I) CAIMEX timeout or 5xx → the learner sees a retry option and their unsent answer is preserved.
16. (I) Unsafe or off-topic input → age-appropriate redirect, a `safety_events` row, and trusted-adult guidance for serious concerns.
17. (E) Tutoring turns stay grounded: retrieved chunk IDs are recorded for each AI turn.

**Adaptivity and misconceptions**

18. (E) The demo learner answers "a force is needed to keep it moving". The misconception is detected (distractor or AI with confidence ≥ threshold, otherwise a follow-up question is asked). The next explanation or example changes, and the reason is visible and stored in `lesson_plans`.
19. (E) The Mastery Passport shows each state change with the answers behind it.
20. (I) Weak or misconception objectives generate revision items. Completing them updates the schedule and history.

**WhatsApp**

21. (I) The webhook GET verify handshake works. A POST with a bad signature returns 401 and is not processed.
22. (I) A duplicate delivery (same message ID) is processed exactly once.
23. (I) Linking: the code is single-use, hashed, expires after 10 minutes and is attempt-limited. The phone number alone never links.
24. (E/M) Start the topic in the PWA → continue on WhatsApp (same session ID, same state) → return to the PWA and see the WhatsApp messages and updated mastery.
25. (I) Reminders are sent only with opt-in, respect frequency caps and quiet hours, and STOP opts out immediately.

**PWA, offline, quality**

26. (M) The app installs on Android Chrome. The app shell and saved lessons open in airplane mode, with AI features clearly marked as needing a connection.
27. (E) Answers submitted offline sit in the outbox and sync exactly once on reconnect. The UI never shows "saved" before the server confirms.
28. (E) Every route has empty, loading, error and success states. Axe shows no serious accessibility violations. The low-motion setting is honoured.
29. (M) Performance on a low-end Android over 3G-like throttling: first load of the dashboard is under ~3 s after install, with tap targets ≥ 44 px.
30. (I) Secrets: `next build` client bundles contain no `CAIMEX`, `WHATSAPP` or `DATABASE` values, and server modules are `server-only`. Preview deployments use a non-production Neon branch.

**Expo readiness**

31. The full demo script (blueprint §11) runs three times in a row from a demo reset without manual DB edits, and every claim made to judges maps to a working, tested feature.
