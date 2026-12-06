# NEXORA — Build status

_Last updated: 2026-12-05. This page is the source of truth for what works. Nothing not listed under "Working" should be claimed in a demo._

## Working (tested)

| Area | What works | Evidence |
|---|---|---|
| Platform | Next.js 16 on Vercel, Neon Postgres (Frankfurt) via Vercel Marketplace, migrations + idempotent curriculum seed on every deploy, `/api/health` | build, health check |
| Accounts | Username + password registration (no phone/email needed), scrypt hashing, server-side sessions (httpOnly cookie, 14-day expiry), sign-in rate limiting, under-16 guardian consent recorded, consent + audit records | e2e |
| Onboarding & profile | Form, language preference, goals, confidence, study preference; learning profile (strengths/gaps from evidence); settings | e2e |
| Curriculum | Physics → Forces and motion → **Newton's Second Law** (3 objectives, 6 misconceptions, 19 questions) and Mathematics → Algebra → **Linear equations** (3 objectives, 6 misconceptions, 22 questions: inverse operations, brackets/both sides, forming equations from Zimbabwean contexts); explanations, local examples, worked examples, remediation for every misconception; structural validator. Both are pilot drafts pending teacher review | unit |
| Learning engine (no AI) | Session state machine: diagnose → plan → teach → practise → remediate/adapt → verify → next objective; one active session per topic, resumable; recorded lesson plans with a plain-language reason | integration + e2e |
| Assessment | Deterministic scoring (MCQ keys, numeric with tolerance, units/decimal-comma parsing); misconception detection from tagged distractors and known wrong values; idempotent answers (client answer id); hint ladder (hinted answers are non-independent) | unit + integration |
| Mastery | Versioned deterministic rules (`mastery-rules-2026.1`), recomputable from evidence; mastery events with reason + evidence answer ids; spaced review scheduling | unit + integration |
| Screens | Landing, register, sign-in, onboarding, dashboard, subjects, topic explorer, tutoring workspace, Mastery Passport, revision centre, profile, settings, privacy notice, 404/error/loading states | e2e (mobile 390px + desktop 1280px) |
| PWA | Manifest + icons (installable), service worker caching static assets and public pages, offline fallback page, offline banner; learner pages are never cached on the device | build |
| Offline study notes | `/notes/<topic>` study notes with worked examples and practice; **Save for offline** keeps them on the phone (Cache Storage), listed in Revision and on the offline page | browser (offline) |
| Unsent answers | An answer submitted with no connection is kept on the phone and sent automatically when the signal returns, with the same answer id so it is never counted twice | browser (offline) |
| Data and account controls | Settings: **Download my data** (JSON of everything stored, no secrets), **Change password** (signs out other devices), **Delete my account** (password + typing DELETE; all learner data removed, audit entries anonymised) | integration + browser |
| Report a question | "Report a problem with this question" after every answer; reports are tied to the learner's own answer, anonymous to reviewers, listed in the teacher view with Fixed / Not a problem | integration + browser |
| WhatsApp menu and language | **MENU** (or HELP) opens a tap-to-choose list: continue, practise, progress, language and every available topic by subject; **LANGUAGE** sets English / Shona / Ndebele (saved to the same profile as the web app; lessons stay English until translations are reviewed) | unit + integration |
| WhatsApp delivery receipts | Meta's sent / delivered / read / failed receipts are stored per message (no recipient or text), never moving backwards; failures are logged with Meta's error code | unit + integration |
| Install prompt | Dashboard card: **Install** uses the browser's own install prompt (Android/desktop Chrome); on iPhone it shows the Add to Home Screen steps; hidden once installed or for 14 days after "Not now" | browser |
| Progress trend | Progress page: questions answered per week and objectives verified at the end of each week, last 8 weeks, from saved evidence (web + WhatsApp), with tooltips and a table view | unit + browser |
| Study reminders | Settings: opt-in browser notifications (Web Push, VAPID keys server-side). Off by default; at most one a day at about 5 pm Harare time (Vercel Cron, Hobby plan: once a day, within the hour), only if the learner hasn't studied that day; gentle wording; "Send a test"; turning off forgets every device. On iPhone the app must be installed first. WhatsApp reminders are not built (they need a Meta-approved template) | integration (sending mocked) + browser up to the push service |
| Security basics | Secrets only in Vercel env; all learning writes server-side with ownership checks; other learners get 404 on someone else's session; zod validation at every action | integration + e2e |

| One-tap demo | "Try as a learner" / "Try as a teacher" on the home page: a fresh, passwordless demo account per tap (no sign-up), deleted with all its data after 24 h; demo banner in the app | integration + browser |
| Teacher view (`/teach`) | Class misconception map (who showed each misconception, still held vs resolved), "suggested for tomorrow" re-teach plan linked to the remediation note, objective mastery across the class, learners flagged for support, live feed of mastery changes (auto-refresh). All numbers come from recorded evidence. Learners join a class with a code in Settings and can leave. **Sample class `DEMO4B`**: 12 *simulated* learners (labelled "sim") answer through the real engine at deploy time; demo learners join it, so a judge's answers appear in the teacher view. Real teacher sign-up is not built — teacher accounts exist only via the demo | integration + browser |
| WhatsApp channel (live in test mode) | Meta WhatsApp Cloud API adapter written from the official docs; one-time-code account linking from Settings (no phone numbers stored, only keyed hashes; BSUID support); LEARN / answer / NEXT / HINT / PROGRESS / UNLINK over the **same** engine and sessions as the web app; deduplicated retries; consent + audit records. **Live state:** `WHATSAPP_MODE=sandbox` in Vercel; Meta test number +1 555 185 9850 registered (`CONNECTED`, Cloud API); webhook override registered with the secret URL key (App Secret not available, so the sandbox-only URL key authenticates webhooks); Meta's hello_world template delivered to the registered test phone. The test number only works with up to 5 numbers added in Meta. Confirmed working on a real phone (2026-12-05): linking and a full learner conversation over WhatsApp — see `docs/WHATSAPP_SETUP.md` | unit + integration + live webhook + real-phone conversation |
| Integration readiness | Provider-neutral adapter ports (payments, messaging, AI, learning-platform partner), provider catalog with access status, registry with independent `<PREFIX>_MODE` switches (default `disabled`); core proven independent of every provider. **No external provider adapter exists.** See `docs/ECOSYSTEM_INTEGRATION.md` | unit |

## Not built yet (do not demo as working)

- **Econet ecosystem integrations**: EcoCash payments, Econet A2P/SMS, EcoChat, Akello and zero-rated data are *not integrated*. They wait on confirmed access and commercial agreements. NEXORA has no Econet partnership or affiliation.

- **CAIMEX AI tutoring** — no AI calls exist. All teaching content is pre-written. (Phase 5)
- **WhatsApp for the public**: only the Meta *test* number is connected, so only numbers added in Meta can use it. A public number needs Meta business verification and `WHATSAPP_MODE=live` (which requires the App Secret). Proactive WhatsApp reminders (template messages) are not built. The current access token is a 60-day user token (expires 2027-02-03); replace it with a system-user token before then.
- **More Mathematics/Physics topics**: only Linear equations and Newton's Second Law are live; the rest are listed as "In preparation".
- Teacher self-registration and class creation (teacher accounts exist only through the demo for now).
- Shona / Ndebele lesson content (preference is stored; UI and lessons are English).
- Editing questions in the app (reported questions are listed in the teacher view, but fixes are made in the curriculum files and re-seeded); content is a **pilot draft pending review by ZIMSEC Physics and Mathematics teachers**.
- Monitoring/alerting beyond Vercel's built-in logs.

## Known limitations

- Mastery thresholds are pilot values (2 of last 3 independent correct; verification by a fresh question in the same session). They must be calibrated with teachers; the blueprint's "verification in a later session" spacing is not enforced yet.
- Neon preview branches: the integration also sets the database for Vercel *preview* deployments. Only the production branch deploys today; before using preview deployments, enable Neon preview branching so previews never write to live learner data.
- Rate limits are per-IP; learners behind one school NAT share the registration limit (10 accounts/hour).
