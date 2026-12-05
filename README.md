# NEXORA

> We don't just give you answers. We help you understand.

A personalised learning platform for Zimbabwean ZIMSEC O-Level learners, starting with Physics and Mathematics.
See [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md) for the full architecture and roadmap, and
[`docs/STATUS.md`](docs/STATUS.md) for what is built and what is not.

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS v4 · Drizzle ORM · Neon PostgreSQL (via Vercel Marketplace) · Vercel

## Run locally

```bash
npm install
cp .env.example .env.local          # or: vercel env pull .env.local
npm run db:migrate && npm run db:seed
npm run dev
```

## Tests

```bash
npm test                 # unit (mastery rules, scoring, content) + integration (learning engine on Postgres)
npm run build && npm start -- -p 3100 &
BASE_URL=http://localhost:3100 npm run test:e2e   # full learner journey in Chromium
```

Integration tests use `TEST_DATABASE_URL` (default `postgres://postgres@localhost:5433/nexora_test`).

## Deploying

Vercel runs `npm run vercel-build`: migrations → idempotent curriculum seed → `next build`.
Database credentials come only from Vercel environment variables, never from the repository.

## Layout

```
content/            versioned curriculum (pilot draft, pending teacher review) + validator
drizzle/            SQL migrations
scripts/            migrate, seed
src/app/            routes: (public) landing/auth, onboarding, (app) learner workspace
src/components/     design system (ui/), layout/, learning/
src/server/         auth/, db/, learning/ (engine, mastery rules, scoring, queries), platform/
tests/              unit/, integration/, e2e/
```
