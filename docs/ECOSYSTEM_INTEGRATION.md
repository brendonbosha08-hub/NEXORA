# NEXORA — Econet Ecosystem Readiness & Integration Adapter Layer

_Version 0.1 · 2026-12-05 · Status: architecture approved for design; **no external integration is implemented or live**._

> **Non-affiliation statement.** NEXORA is an independent product. It has no partnership, endorsement or affiliation with Econet Wireless Zimbabwe, EcoCash, Cassava Smartech, Akello or any Econet-group company. This document describes *readiness* to integrate through officially documented channels **if and when** access and commercial terms are agreed. Product copy, demos and Expo materials must not state or imply otherwise.

---

## 1. Principles

1. **Core first, integrations optional.** Every learner can register, learn, be assessed and see mastery on any mobile network (Econet, NetOne, Telecel) or Wi-Fi, with all integrations switched off. This is enforced by tests (`tests/unit/integrations.test.ts`).
2. **Documented APIs only.** An adapter is written only against an official API that NEXORA has authorised access to. Community SDKs, scraped endpoints, USSD automation and reverse-engineered apps are out of bounds. Community SDKs may be read for orientation but never treated as the specification.
3. **One port, many providers.** The learning engine depends on provider-neutral interfaces (`src/server/integrations/ports.ts`), never on a provider.
4. **Independently switchable.** Each provider has its own `<PREFIX>_MODE` = `disabled | sandbox | live` (default `disabled`). A provider becomes *ready* only when its mode is set, access is recorded as confirmed, an adapter exists, and all its credentials are present. Live mode is only allowed in the production environment.
5. **Server-side secrets only.** Credentials live in Vercel environment variables (sensitive type) and are read in `server-only` modules. They are never sent to the browser, WhatsApp/SMS text, logs or Git.
6. **Learner data stays with NEXORA.** Partners receive the minimum data needed for one transaction, with consent. A phone number is never a learner's identity key.

## 2. Research findings (what is actually available)

Research was done on 2026-12-05 from public sources. **The official EcoCash developer portal could not be loaded from the build environment (network policy)**, so EcoCash details below come from secondary sources and remain unverified.

| Service | What it is | Integration surface found | Access status | Confidence |
|---|---|---|---|---|
| **Econet Wireless — connectivity & data** | Mobile network; data bundles. Historically ran education zero-rating (*Econet Zero*, 2014), zero-rated Ruzivo (2016), and discounted e-learning bundles for schools (2020). | No public API. Zero-rating or sponsored data is a **commercial agreement**, not an integration. | Agreement required | Medium (historic programmes; current status unknown) |
| **Econet A2P / Bulk SMS** | Enterprise SMS for OTPs, notifications and transactional alerts, "with API integration". | Econet's A2P product page; no public API docs. Licensed aggregators also route to Econet and other networks. | Agreement required (direct) / documented per aggregator | Medium |
| **EcoCash Open API** | Mobile-money API: C2B payments, transaction lookup and refunds, with a sandbox and merchant onboarding on `developers.ecocash.co.zw`. | Official developer portal (sandbox, merchant credentials after approval). Community SDKs disagree on paths, versions and whether confirmation is by callback or polling, so this must be confirmed on the portal. | Documented, unconfirmed (needs merchant account) | Medium |
| **EcoChat AI** | Econet consumer AI chatbot launched November 2023 on USSD `*449#`, reported as powered by OpenAI; daily, weekly and monthly subscription pricing. | **No public developer API found.** | Not available | Medium-high |
| **Akello SmartLearning** (Cassava Smartech) | ZIMSEC-aligned learning platform: notes, practice exercises, past papers, textbooks/e-library and historic live classes (Kolibri-based on-demand). Tiered subscriptions. Econet's 2026 annual report cites more than 2 million learners reached and "AI-enabled features" (unspecified). | **No public API found.** | Agreement required | Medium (feature detail limited) |

### What this means

- **Payments:** EcoCash is the only candidate with a developer programme. NEXORA can design for it now and build only after merchant onboarding.
- **SMS:** use either a direct Econet A2P agreement or a licensed multi-network aggregator. Econet-only SMS would exclude NetOne and Telecel learners, so a multi-network route is required before SMS becomes learner-facing.
- **EcoChat and Akello:** there is nothing to integrate with technically today. Both are **business-development conversations** (distribution, content or co-marketing), so NEXORA keeps a neutral `LearningPlatformPartner` port and open interoperability formats ready.
- **Connectivity:** no code dependency. NEXORA stays *data-light* on every network. Sponsored or zero-rated access would be a commercial add-on that needs no change to the app beyond serving from stable hostnames.

## 3. Akello capability comparison

Based on public sources. Akello's current AI features are not publicly described, so cells marked "Not documented" are unknown, not absent.

| Capability | Akello SmartLearning (public info) | NEXORA (built or planned) |
|---|---|---|
| ZIMSEC curriculum coverage | **Broad:** primary to A-Level, all subjects; notes, textbooks, past papers | **Narrow by design:** O-Level Physics and Mathematics, one topic deep first |
| Content library / e-books | Yes (Akello E-library, textbooks) | No (not a goal) |
| Past exam papers | Yes | No (possible future practice source, licensed) |
| Live / recorded classes | Historic Digital Classroom (live + replays) | No |
| Practice exercises | Yes | Yes, with deterministic scoring and hint ladder |
| Diagnostic of prior knowledge | Not documented | **Yes:** per-objective diagnostic decides the lesson |
| Misconception detection | Not documented | **Yes:** reviewed misconception catalogue, distractor and wrong-value mapping, remediation |
| Adaptive next step with explanation | Not documented | **Yes:** recorded lesson plans with a learner-visible reason |
| Evidence-based mastery | Not documented ("progress tracking" in Kolibri era) | **Yes:** versioned rules, auditable mastery events, Mastery Passport |
| Spaced revision | Not documented | **Yes:** review scheduling and revision centre |
| AI tutoring | "AI-enabled features" (unspecified) | Planned (CAIMEX), grounded and validated; mastery never AI-decided |
| WhatsApp channel continuity | Not documented | Planned: one learner record across PWA and WhatsApp |
| Offline / low-connectivity | Kolibri heritage (strong offline) | PWA shell + public pages offline; lessons need connection (saved lessons planned) |
| Scale / distribution | 2M+ learners reached (Econet report) | Pilot |

**NEXORA differentiators:** depth over breadth. Its core is the *diagnose → teach → detect misconception → adapt → verify* loop, with mastery evidence a learner, parent or teacher can audit, plus cross-channel continuity.

**Complementary, not competing:**
- Akello supplies **breadth** (library, past papers, classes, distribution); NEXORA supplies **depth** (understanding, misconception repair, verified mastery).
- Possible future collaboration, all requiring an agreement:
  - (a) NEXORA links out to Akello resources for a topic.
  - (b) Akello links learners to a NEXORA diagnostic or mastery check.
  - (c) Licensed past-paper items enter NEXORA's question bank under review.
  - (d) Learners consent to export mastery summaries (xAPI-style statements).
- **Not proposed:** copying, scraping or embedding Akello content without a licence; account linking via Akello credentials.

## 4. Integration architecture

```
              PWA (any network / Wi-Fi)          WhatsApp (any network with data)        SMS (future, multi-network)
                         │                                  │                                      │
                         ▼                                  ▼                                      ▼
            ┌────────────────────────────── Next.js server (Vercel) ───────────────────────────────────────┐
            │  Route handlers / server actions        Webhook endpoints  /api/integrations/<id>/webhook     │
            │          │                                     │  (verify signature → persist event →        │
            │          │                                     │   dedupe by provider id → ack → process)    │
            │          ▼                                     ▼                                              │
            │  ┌───────────────────── NEXORA core (no provider imports) ─────────────────────┐              │
            │  │ learning engine · mastery rules · curriculum · accounts · entitlements       │              │
            │  └───────────────┬────────────────────────────────────────────────┬───────────┘              │
            │                  │ ports (interfaces only)                         │                          │
            │  ┌───────────────▼─────────────── Integration Adapter Layer ──────▼────────────────────────┐ │
            │  │ registry (mode + access + credentials → ready?)   audit · rate limits · idempotency     │ │
            │  │ ┌─────────────┐ ┌────────────────┐ ┌──────────────┐ ┌───────────┐ ┌──────────────────┐   │ │
            │  │ │PaymentProv. │ │MessagingChannel│ │MessagingChan.│ │AiModelProv│ │LearningPlatform  │   │ │
            │  │ │ ecocash*    │ │ whatsapp_cloud*│ │ sms (A2P or  │ │ caimex*   │ │ Partner akello†  │   │ │
            │  │ │             │ │                │ │ aggregator)* │ │ ecochat‡  │ │                  │   │ │
            │  │ └─────────────┘ └────────────────┘ └──────────────┘ └───────────┘ └──────────────────┘   │ │
            │  └──────────────────────────────────────────────────────────────────────────────────────────┘ │
            └──────────────────────────────────────────────────────────────────────────────────────────────┘
                                   │ server-side HTTPS only, credentials from Vercel env
             * documented API, awaiting account   † agreement required   ‡ no public API — not integrable
```

**Implemented now** (framework only, no external calls):
- `src/server/integrations/ports.ts`: provider-neutral interfaces.
- `src/server/integrations/catalog.ts`: provider descriptors with access status, official source and required credential *names*.
- `src/server/integrations/registry.ts`: readiness logic, `getIntegration()` (returns `null` when unavailable) and `requireIntegration()` (typed error). The factory map is intentionally empty.
- `tests/unit/integrations.test.ts`: proves that defaults are disabled, unconfirmed access is blocked, switches are independent, secrets never appear in status, and neither core nor client code imports the layer.

### Adapter interfaces (summary)

| Port | Key methods | Contract |
|---|---|---|
| `PaymentProvider` | `initiate`, `lookup`, `refund?`, `parseNotification?` | NEXORA reference = idempotency key; **status is confirmed by `lookup`**, never by trusting a callback body; amounts in minor units with currency |
| `MessagingChannel` | `send`, `parseInbound?`, `maxTextLength` | Opt-in recipients only; `messageKey` prevents double sends; inbound signature verification inside the adapter |
| `AiModelProvider` | `generateStructured`, `embed?` | JSON-schema output re-validated with zod by the caller; timeouts; usage reported for cost logs |
| `LearningPlatformPartner` | `relatedResourceUrl?`, `exportProgress?` | Pseudonymous partner refs; export only with learner (and guardian) consent |

### Payments without coupling the core: entitlements

The core never asks "did EcoCash pay?". It asks "does this learner or institution hold an **entitlement**?" Payments create entitlements; any provider can do that, and so can an administrator (e.g. a school sponsorship). **Learning is never blocked by payment in the MVP.**

Future tables (not migrated yet):

| Table | Purpose |
|---|---|
| `institutions`, `institution_members` | Schools buying seats; teacher access |
| `plans`, `entitlements` | What is unlocked, for whom, until when; `source` = `free \| sponsor \| payment` |
| `payment_intents` | Our reference (unique), payer account, amount, provider, state, idempotency key, timestamps |
| `payment_events` | Every provider notification and lookup result, raw payload minimised, deduplicated by provider reference |
| `outbound_messages` | Channel, purpose, message key (unique), status, provider id. **No message bodies containing personal data are retained** |
| `channel_consents` | Per-channel opt-in/opt-out with timestamps (SMS reminders, WhatsApp) |
| `integration_events` | Generic inbound webhook log: provider, provider event id (unique), signature valid, status, attempts |

Wallet numbers used for a payment are stored encrypted (application-level, key in env) and only as long as reconciliation requires.

## 5. Dependencies

| Dependency | Needed for | Owner | Lead time risk |
|---|---|---|---|
| EcoCash merchant account + developer portal access (sandbox then live), KYC | Payments | NEXORA business | High: business registration, KYC, settlement account |
| Registered business entity, tax and bank details | EcoCash, A2P, Meta verification | NEXORA business | High |
| Econet A2P enterprise agreement **or** licensed multi-network SMS aggregator; sender-ID registration | SMS reminders / OTP | NEXORA business | Medium |
| Meta Business verification, WhatsApp number, templates | WhatsApp | NEXORA business | Medium-high |
| CAIMEX runtime key with budget | AI tutoring | NEXORA | Low-medium |
| Partnership discussions (Econet/Cassava) | Zero-rating, EcoChat distribution, Akello collaboration | NEXORA leadership | Unknown; optional |
| Data-protection review (Cyber and Data Protection Act; minors) | Any data sharing, payments, messaging | Qualified adviser | Medium |
| Network allow-list for build/test environment (`developers.ecocash.co.zw`, provider API hosts) | Reading official docs, sandbox testing | NEXORA dev | Low |

Commercial unknowns to confirm before building: transaction fees, settlement currency (USD/ZWG), refund rules, minimum volumes, SMS pricing per network, sender-ID rules, and permitted use with learners under 18.

## 6. Security requirements

1. **Secrets:** Vercel *sensitive* env vars per environment; separate sandbox and live credentials; **live credentials exist only in Production**; rotation procedure documented; never logged or echoed (enforced by test for status output).
2. **Server-only:** all adapter modules import `server-only`; tests fail if a client component imports the layer.
3. **Inbound webhooks:** verify signature, shared secret or allow-listed source as the provider documents. Then persist before processing, dedupe on the provider event id (unique index), respond fast, process idempotently, and retry via a cron sweeper.
4. **Payment truth:** a payment is "succeeded" only after an authenticated `lookup` confirms amount, currency, reference and state. Amount mismatch → flag and do not grant entitlement. Never grant on client-side redirect.
5. **Idempotency:** unique NEXORA reference per attempt; retries reuse it; outbound messages keyed by `messageKey`.
6. **Validation:** zod schemas at every provider boundary; unknown fields dropped; provider text never rendered as HTML.
7. **Least data:** MSISDN only for the channel or transaction that needs it, encrypted at rest; partners get pseudonymous references; no learner data to EcoChat/Akello without a signed data-sharing agreement and consent.
8. **Minors:** payment and SMS flows for under-18s require guardian involvement (payer can be the guardian/institution). No marketing messages to learners; reminders are opt-in with frequency caps and STOP handling.
9. **Abuse and cost controls:** per-user and per-provider rate limits, spend caps (SMS and AI), circuit breaker per provider (open after repeated failures → adapter treated as unavailable).
10. **Audit:** every enable/disable change, payment state change and outbound message is written to `audit_events` / provider event tables.
11. **Kill switch:** setting `<PREFIX>_MODE=disabled` disables a provider at the next request with no redeploy of code (env change + redeploy on Vercel, or a feature-flag table in a later phase).

## 7. Keeping NEXORA usable on every network

- PWA and WhatsApp work over any mobile data network or Wi-Fi; no Econet-specific dependency exists in the core.
- Pages are lightweight; maths renders without images; the app shell and public pages work offline.
- SMS, if added, must use a route that reaches Econet, NetOne and Telecel numbers. Econet-only SMS can be an *additional* route, not the only one.
- Payments, if added, must not be the only path to learning. Any paid tier needs at least one non-EcoCash route (e.g. institutional/sponsor entitlement) so learners on other networks are not excluded.
- USSD is out of scope: it needs an operator agreement per network and is not a documented public API.

## 8. Phased roadmap

| Phase | Scope | Entry condition | Exit condition |
|---|---|---|---|
| **E0 — Readiness** ✅ *(this change)* | Ports, provider catalog, registry, independent switches, tests, this document | — | Core passes all tests with every integration disabled |
| **E1 — Entitlements & institutions (internal)** | `entitlements`, `institutions`, sponsor/admin-granted access; no external payment | Product decision on any paid tier | Learning still free by default; entitlements auditable |
| **E2 — Messaging** | `whatsapp_cloud` adapter (core Phase 7); then SMS via multi-network aggregator or Econet A2P for opt-in revision reminders and OTP | Meta verification; SMS agreement + sender ID; consent model approved | Opt-in, STOP, caps, delivery receipts, dedupe tested in sandbox |
| **E3 — EcoCash sandbox** | `ecocash` adapter built from the **official portal** docs; `payment_intents` / `payment_events`; webhook + lookup reconciliation | Merchant onboarding; portal access; fees and settlement confirmed | Sandbox: success, failure, timeout, duplicate callback, amount mismatch, refund all tested |
| **E4 — EcoCash live (limited)** | Live for guardians/institutions only, small pilot | Legal/data-protection sign-off; production credentials | Reconciliation report matches provider statements for the pilot period |
| **E5 — Ecosystem partnerships (optional)** | Zero-rated or sponsored data, EcoChat distribution, Akello collaboration (deep links, licensed items, consented progress export) | Signed agreements defining APIs, data sharing and branding | Each adapter follows the same port, switch and security rules |

Nothing in E2–E5 is built until its entry condition is met and recorded in `catalog.ts` (`access: "confirmed"`).

## 9. Open questions for the NEXORA team

1. Will NEXORA have a paid tier at all for the pilot, or institution/sponsor-only access?
2. Is the business entity registered (needed for EcoCash merchant, A2P and Meta)?
3. Is an approach to Econet/Cassava planned (zero-rating, distribution, Akello)? Who owns that relationship?
4. Preferred SMS route: direct Econet A2P plus others, or one licensed aggregator?
5. Which payer is targeted first: guardian, school, or sponsor?

## Sources

- EcoCash developer portal (official; not loadable from the build environment): https://developers.ecocash.co.zw/
- Community SDKs and guides referencing the portal (orientation only, not a specification): [Interesting-Minds/Ecocash-multitenant](https://github.com/Interesting-Minds/Ecocash-multitenant), [kinsleykajiva/ecocash-with-java](https://github.com/kinsleykajiva/ecocash-with-java), [ecocash Dart docs](https://pub.dev/documentation/ecocash/latest/), [zimapps EcoCash integration guide](https://zimapps.co.zw/blog/ecocash-integration-zimbabwe-business-apps-complete-guide)
- Econet A2P: https://www.econet.co.zw/a2p/
- SMS aggregators listing Econet routes (examples, unverified claims): [Africa's Talking](https://africastalking.com/sms/bulksms), [BulkSMS.com Zimbabwe](https://www.bulksms.com/countries/z/zimbabwe)
- EcoChat AI launch coverage: [Chronicle](https://www.chronicle.co.zw/econet-launches-ecochat-artificial-intelligence-driven-chatbot/), [NewsDay](https://www.newsday.co.zw/local-news/article/200019272/econet-launches-ecochat-ai-an-artificial-intelligence-driven-chatbot), [Herald](https://www.heraldonline.co.zw/econet-launches-ecochat-ai-an-artificial-intelligence-driven-chatbot/)
- Akello: [Akello SmartLearning](https://www.akello.co/products/smartlearning), [App Store listing](https://apps.apple.com/us/app/akello-smartlearning/id6504407895), [Akello Digital Classroom launch (2020)](https://spikedmedia.co.zw/cassava-smartech-launches-akello-digital-classroom-to-help-students-learn-from-home/), [Akello Edutech launch (2019)](https://www.thestandard.co.zw/2019/02/27/cassava-launches-integrated-smart-digital-learning-platform), [Econet 2026 integrated annual report](https://ewzinvestor.com/econet-wireless-zimbabwe-integrated-annual-report-2026/)
- Econet education connectivity history: [Econet Zero (TechZim, 2014)](https://techzim.co.zw/2014/03/econet-zero-econet-announces-free-access-50-educational-websites/), [Ruzivo Digital Learning (TechCabal, 2016)](https://techcabal.com/2016/02/15/zimbabwean-mobile-operator-econet-wireless-launches-ruzivo-digital-learning-an-e-learning-product/), [COVID-19 e-learning bundles (Pindula, 2020)](https://news.pindula.co.zw/2020/05/06/full-text-econet-avails-covid-19-response-students-e-learning-data-bundle-package)
