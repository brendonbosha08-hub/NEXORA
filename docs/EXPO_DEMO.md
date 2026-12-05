# NEXORA — Expo demo script, fallback plan and technical walkthrough

_For the ECONET ENOVATE EXPO. Every step below uses features that work today (see `docs/STATUS.md`). Do not demo anything that is not listed there. NEXORA has no Econet partnership or affiliation — do not imply one._

Site: **https://nexora-three-delta-37.vercel.app** · WhatsApp test number: **+1 555 185 9850**

---

## 1. The day before

- [ ] Laptop and **two phones** charged; one phone with mobile data as a backup to the venue Wi-Fi.
- [ ] Every phone that will message NEXORA is in Meta's **WhatsApp → API Setup → To** list (max 5) and has received the test number's *hello world* message, so the chat already exists. (A test number cannot be messaged "cold".)
- [ ] On the demo phone: open the site, tap **Try as a learner**, go to **Settings → WhatsApp**, link it (`LINK <code>` in the Test Number chat), send **LEARN** once. This proves the chain works.
- [ ] On the laptop, keep these tabs open:
  1. Home page (signed out)
  2. A learner demo dashboard (**Try as a learner**)
  3. A teacher demo (**Try as a teacher** in a private window) → `/teach`
  4. `/lab/forces`
- [ ] Open `https://nexora-three-delta-37.vercel.app/api/health` → it must say `"ok":true`.
- [ ] Take fresh **backup screenshots** of each step (section 4) in case the network fails.
- [ ] The WhatsApp token expires on **2027-02-03** — check it is still valid (send **HELP** on WhatsApp).

## 2. The 5-minute script

**Opening line (10 s):**
> "Most AI tools give learners answers. NEXORA is a tutor for ZIMSEC O-Level Maths and Physics that finds *why* a learner is wrong, fixes that idea, and proves they've understood — on the web or on WhatsApp."

**Step 1 — One tap, real account (30 s)**
- Home page → **Try as a learner**. "No sign-up: a private demo account, deleted after 24 hours."
- Dashboard: point at the **Today** card (streak, lesson of the day) and the **pre-loaded Maths progress**: one objective already verified.

**Step 2 — Diagnose and catch a misconception (60 s)**
- **Learn → Physics → Newton's Second Law → Start**.
- First diagnostic question (kombi at a constant 60 km/h). Ask the judge: *"What's the resultant force?"* Most people pick **B — forwards**. Submit B.
- NEXORA shows **"Misconception spotted: Thinks a force is needed to keep things moving."**
- Open **How NEXORA decided**: the saved answer record, the question version, how it was marked, and *"AI used: none — scoring and mastery are deterministic."*

**Step 3 — Adaptive teaching (45 s)**
- **Continue** → finish the diagnostic → NEXORA plans the lesson and says *why* ("your answer suggested …"), then teaches with a remediation note and a local example.

**Step 4 — Prove it with the force lab (30 s)**
- Open **🧪 Try the force lab**. Ask: *"If I double the mass, what happens to the acceleration?"* Let them predict, then **Run**. The ghost of the last run shows half the distance.

**Step 5 — Continue on WhatsApp (60 s)** — _the moment judges remember_
- On the phone (already linked): send **LEARN**. NEXORA continues the **same** lesson. Answer a question.
- On the laptop: **Dashboard** says "Last active … on WhatsApp"; **Resume** opens the same step. **Progress → Evidence history** shows the **Channel: WhatsApp** column.

**Step 6 — The teacher view (45 s)**
- Switch to the teacher tab (`/teach`). "Your answers just appeared here." Show the **misconception map**, **Suggested for tomorrow**, and learners flagged **needs support**. Mention the sample learners are labelled *simulated* and were driven through the real engine.

**Close (10 s):**
> "Meta AI gives answers. NEXORA diagnoses what you misunderstand, teaches it, proves you've mastered it, and shows your teacher."

## 3. If something goes wrong

| Problem | What to do |
|---|---|
| Venue Wi-Fi is slow or down | Hotspot from the backup phone. The site is light and works on mobile data. |
| Site does not load at all | Use the backup screenshots (section 4) and narrate. Then check `/api/health`. |
| WhatsApp does not reply within ~10 s | Say "Meta's test number can be slow", show the web app continuing instead, and show the earlier WhatsApp answers in **Progress → Evidence history** (Channel = WhatsApp). |
| WhatsApp says "isn't on WhatsApp" | Use the existing *Test Number* chat, never a fresh `wa.me` link. |
| Judge's own phone wants to try WhatsApp | Only numbers added in Meta can. Offer the web demo on their phone instead (**Try as a learner**). |
| "Too many attempts" message | Rate limits protect real learners; use another demo tab or wait a few minutes. |
| Teacher view looks empty | Refresh after ~30 s: the sample class builds itself in the background after the first demo tap following a deploy. |

## 4. Backup screenshots

Captured from the live site in `docs/screenshots/` (retake the day before; add your own WhatsApp screenshot as 6):

1. Home page with **Try as a learner / teacher**
2. Dashboard with the Today card
3. Misconception spotted + **How NEXORA decided** open
4. Teaching step with the "why" reason
5. Force lab after a run
6. WhatsApp conversation (LINK → LEARN → answer)
7. Progress → Evidence history showing Channel = WhatsApp
8. Teacher view (`docs/teacher-view.png`)

## 5. Questions judges may ask

- **"Is this just ChatGPT?"** No AI marks answers or decides mastery. Marking uses answer keys and known wrong-answer patterns; mastery uses versioned rules (`mastery-rules-2026.1`) recomputable from saved evidence. The CAIMEX AI tutor is the next phase and will only *explain*.
- **"How do you know they really learned it?"** An objective is verified only after independent correct answers (hints don't count) and a fresh verification question.
- **"Is the content accurate?"** It is a pilot draft written against the O-Level scope and clearly labelled as awaiting review by ZIMSEC teachers.
- **"What about data costs?"** Light pages, installable app, and the same lessons over WhatsApp.
- **"Privacy for children?"** Guardian consent for under-16s; no phone numbers, schools or birthdays stored; WhatsApp is stored only as a keyed hash.
- **"Does it work with Econet?"** It is designed so services like EcoCash or SMS could be added later as separate, switchable adapters, but **no Econet integration exists and there is no partnership**.

## 6. Technical walkthrough (for technical judges)

```
Learner ──► PWA (Next.js 16 on Vercel, fra1) ─┐
                                               ├─► Learning engine (server) ─► Neon Postgres (Frankfurt)
Learner ──► WhatsApp ─► Meta Cloud API ─► /api/whatsapp/webhook ─┘
```

- **One engine, two channels.** `src/server/learning/engine.ts` is used by both the web app (`src/server/learning/actions.ts`) and WhatsApp (`src/server/channels/whatsapp/conversation.ts`). There is no second tutor.
- **Evidence model.** Every answer is a row in `assessment_answers` (question version, channel, hints, independent flag). Misconceptions are rows in `misconception_evidence`. Mastery changes are `mastery_events` with the reason and the answer ids used.
- **Idempotency.** Web answers carry a client answer id; WhatsApp answers use the WhatsApp message id, so Meta's retries never double-count (`integration_events` dedupes webhooks).
- **Security.** Secrets only in Vercel environment variables. Webhooks are authenticated (secret URL key in test mode; signed requests in live mode). WhatsApp identities are stored as keyed HMACs. Server-side ownership checks on every session.
- **Tests.** Unit and integration tests (`npm test`) cover scoring, mastery rules, WhatsApp parsing and signing, the full WhatsApp conversation over the shared engine, demo accounts and the teacher view.
- **Integration readiness.** `src/server/integrations/` defines provider-neutral ports with independent on/off switches; see `docs/ECOSYSTEM_INTEGRATION.md`.
