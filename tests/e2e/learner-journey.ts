/**
 * End-to-end learner journey against a running NEXORA server (no AI):
 * register → onboarding → diagnostic (with a misconception) → adapted lesson → practice →
 * remediation → verification → mastery evidence in the Mastery Passport.
 *
 *   BASE_URL=http://localhost:3100 npx tsx tests/e2e/learner-journey.ts [screenshotDir]
 */
import { chromium, type Page } from "playwright";
import { randomUUID } from "node:crypto";
import { catalog } from "../../content/catalog";
import type { QuestionDef } from "../../content/types";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const SHOTS = process.argv[2];
const questions: QuestionDef[] = catalog.flatMap((s) => s.topics.flatMap((t) => t.objectives.flatMap((o) => o.questions)));

function find(stem: string) {
  const norm = (x: string) => x.replace(/\s+/g, " ").trim();
  const q = questions.find((q) => norm(stem).includes(norm(q.stem).slice(0, 60)));
  if (!q) throw new Error(`Unknown question on screen: ${stem.slice(0, 80)}`);
  return q;
}

let shot = 0;
async function snap(page: Page, name: string) {
  if (!SHOTS) return;
  await page.screenshot({ path: `${SHOTS}/${String(++shot).padStart(2, "0")}-${name}.png`, fullPage: true });
}

/** waits up to 8s for the locator to be visible (pages stream in) */
async function seen(l: import("playwright").Locator) {
  return l.first().waitFor({ state: "visible", timeout: 8000 }).then(() => true, () => false);
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

async function answer(page: Page, mode: "correct" | "misconception") {
  await page.getByRole("button", { name: "Check my answer" }).waitFor();
  const stem = await page.locator("#main .text-lg").first().innerText();
  const q = find(stem);
  if (q.type === "mcq") {
    const opt = mode === "correct" ? q.options.find((o) => o.correct)! : q.options.find((o) => o.misconception)!;
    await page.locator("label", { hasText: opt.body }).first().click();
  } else {
    const value = mode === "correct" ? q.answer : q.commonErrors![0].value;
    await page.getByLabel(/Your answer/).fill(`${value} ${q.unit}`);
  }
  await page.getByRole("button", { name: "Check my answer" }).click();
  await page.getByRole("button", { name: /Continue/ }).waitFor();
  return q;
}

/** clicks Continue / I'm ready and waits until the workspace shows the next step */
async function cont(page: Page) {
  const before = await page.locator("#main").innerText();
  await page.getByRole("button", { name: /Continue|I.m ready to practise/ }).first().click();
  await page.waitForFunction((prev) => {
    const m = document.querySelector("#main");
    return !!m && m.innerText !== prev && !m.querySelector("[aria-busy=true]");
  }, before);
}

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  console.log("Landing & registration");
  await page.goto(BASE);
  await snap(page, "landing");
  assert(await seen(page.getByText("understanding").first()), "landing shows the NEXORA promise");
  await page.getByRole("link", { name: "Get started" }).click();
  const username = `demo_${randomUUID().slice(0, 6)}`;

  // validation errors are shown, nothing is created
  await page.getByRole("button", { name: "Create account" }).click();
  assert(await seen(page.getByText("Enter your first name.")), "registration validates required fields");

  await page.getByLabel("First name").fill("Chipo");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("strong-pass-123");
  await page.getByLabel("Age group").selectOption("13-15");
  assert(await seen(page.getByText("parent or guardian needs to agree")), "under-16 learners see the guardian consent step");
  await page.getByLabel("Parent or guardian's name").fill("Mrs Moyo");
  await page.getByText("My parent or guardian has read").click();
  await page.getByText("I agree to the terms").click();
  await snap(page, "register");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/onboarding");

  console.log("Onboarding");
  await page.getByText("Form 4").click();
  await page.getByText("Understand Physics better").click();
  await snap(page, "onboarding");
  await page.getByRole("button", { name: "Continue to my dashboard" }).click();
  await page.waitForURL("**/dashboard");
  assert(await seen(page.getByRole("heading", { name: /Chipo/ })), "dashboard greets the learner");
  await page.getByText("Topic progress").waitFor();
  await snap(page, "dashboard-empty");

  console.log("Diagnostic");
  await page.getByRole("button", { name: /Start learning/ }).click();
  await page.waitForURL("**/learn/**");
  const sessionUrl = page.url();
  await snap(page, "diagnostic-q1");
  const first = await answer(page, "misconception");
  assert(first.code === "PHYS.N2L.O1.Q1", "first diagnostic question is the kombi question");
  assert(await seen(page.getByText(/Misconception spotted/)), "misconception is identified from the answer");
  await snap(page, "diagnostic-feedback-misconception");
  await cont(page);
  for (let i = 0; i < 3; i++) {
    await answer(page, "correct");
    await cont(page);
  }

  console.log("Adapted lesson");
  assert(await seen(page.getByText(/why this step/i)), "lesson explains why it was chosen");
  assert(await seen(page.getByText(/Clearing up a misconception/)), "lesson includes a misconception remediation");
  assert(await seen(page.getByText(/Samora Machel/)), "lesson includes a Zimbabwean local example");
  await snap(page, "lesson");

  // resume across reload / device: the same session state comes back
  await page.goto(`${BASE}/dashboard`);
  await page.getByRole("link", { name: /Resume session/ }).click();
  await page.waitForURL(sessionUrl);
  assert(await seen(page.getByText(/why this step/i)), "session resumes at the same step");
  await cont(page);

  console.log("Practice → remediation → verification");
  await page.getByRole("button", { name: /I need a hint/ }).click();
  await page.getByText("Hint 1:").waitFor();
  assert(true, "hint ladder reveals a hint");
  await snap(page, "practice-hint");
  await answer(page, "correct");
  assert(await seen(page.getByText("Correct, with a hint")), "hinted answer is marked as guided, not independent");
  await cont(page);
  await answer(page, "misconception");
  await cont(page);
  assert(await seen(page.getByText(/Adapted for you/)), "a repeated misconception changes the next teaching step");
  await snap(page, "remediation");
  await cont(page);

  let guard = 0;
  while (!(await page.getByText(/Independent check/).isVisible()) && guard++ < 6) {
    await page.getByRole("button", { name: "Check my answer" }).waitFor();
    if (await page.getByText(/Independent check/).isVisible()) break;
    await answer(page, "correct");
    await cont(page);
  }
  assert(await seen(page.getByText(/Independent check/)), "practice leads to an independent verification question");
  await snap(page, "verification");
  await answer(page, "correct");
  assert(await seen(page.getByText(/Verified mastery/).first()), "verification moves the objective to verified mastery");
  await snap(page, "verified");
  await cont(page);
  assert(await seen(page.getByText(/Fast track/)), "next objective (diagnostic correct) is fast-tracked");

  console.log("Mastery Passport");
  await page.goto(`${BASE}/progress`);
  assert(await seen(page.getByText("Verified mastery").first()), "passport shows the verified objective");
  assert(await seen(page.getByText(/Why the status changed/).first()), "passport explains why each status changed");
  await snap(page, "passport");

  console.log("Sign out / sign in / access control");
  await page.goto(`${BASE}/settings`);
  await page.getByRole("button", { name: "Sign out" }).last().click();
  await page.waitForURL(BASE + "/");
  await page.goto(sessionUrl);
  await page.waitForURL("**/sign-in");
  assert(true, "signed-out learners are redirected to sign-in");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  assert(await seen(page.getByText("don’t match").or(page.getByText("don't match"))), "wrong password is rejected");
  await page.getByLabel("Password").fill("strong-pass-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/dashboard");
  assert(await seen(page.getByText(/1 of 3 objectives verified/)), "progress persisted across sign-out and sign-in");

  // another learner cannot open this learner's session
  const other = await browser.newContext();
  const op = await other.newPage();
  await op.goto(`${BASE}/register`);
  await op.getByLabel("First name").fill("Tendai");
  await op.getByLabel("Username").fill(`other_${randomUUID().slice(0, 6)}`);
  await op.getByLabel("Password").fill("another-pass-1");
  await op.getByLabel("Age group").selectOption("18+");
  await op.getByText("I agree to the terms").click();
  await op.getByRole("button", { name: "Create account" }).click();
  await op.waitForURL("**/onboarding");
  await op.getByRole("button", { name: "Continue to my dashboard" }).click();
  await op.waitForURL("**/dashboard");
  await op.goto(sessionUrl);
  assert(await seen(op.getByText("We couldn't find that page").or(op.getByText("We couldn’t find that page"))), "another learner gets 404 for someone else's session");

  // desktop layout
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto(`${BASE}/dashboard`);
  await page.getByText("Topic progress").waitFor();
  await snap(page, "dashboard-desktop");
  await page.goto(`${BASE}/subjects/physics`);
  await page.getByRole("heading", { name: "Learning objectives" }).first().waitFor();
  await snap(page, "topic-explorer-desktop");
  await page.goto(`${BASE}/progress`);
  await page.getByText(/Why the status changed/).first().waitFor();
  await snap(page, "passport-desktop");

  const relevant = errors.filter((e) => !/favicon|Failed to load resource.*404/.test(e));
  assert(relevant.length === 0, `no browser errors (${relevant.join(" | ") || "none"})`);
  await browser.close();
  console.log("\nE2E learner journey passed.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
