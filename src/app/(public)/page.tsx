import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { ButtonLink } from "@/components/ui/button";
import { startDemoAction } from "@/server/classes/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { ArrowRight, AtomIcon, ChartIcon, PiIcon, SparkIcon, WifiOffIcon } from "@/components/ui/icons";

const FEATURES = [
  { icon: SparkIcon, title: "Adaptive learning", body: "A short diagnostic finds your gaps, then the lesson changes to fit you." },
  { icon: ChartIcon, title: "Mastery with evidence", body: "See exactly which answers moved a topic to mastered — and why." },
  { icon: PiIcon, title: "Zimbabwean context", body: "Kombis, scotch carts, ZUPCO buses — examples from home, aligned to ZIMSEC." },
  { icon: WifiOffIcon, title: "Data-friendly", body: "Light pages built for mobile data, installable on your phone." },
];

export default function Landing() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/sign-in" className="focus-ring whitespace-nowrap rounded-full border border-indigo-glow/40 px-4 py-2 text-sm font-semibold text-ink-100 hover:bg-white/5">
            Sign in
          </Link>
          <span className="hidden sm:block">
            <ButtonLink href="/register" size="sm">
              Create account
            </ButtonLink>
          </span>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-8 pb-16 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-semibold text-gold-400">
              ZIMSEC O-Level · Forms 3–4
            </p>
            <h1 className="text-5xl leading-[1.05] font-extrabold text-white sm:text-6xl">
              Learn with
              <br />
              <span className="text-gradient">understanding</span>
            </h1>
            <p className="mt-6 max-w-lg text-xl text-ink-200">
              We don&apos;t just give you answers.
              <br />
              We help you <span className="font-bold text-gold-400">understand</span>.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/register" size="lg">
                Get started <ArrowRight className="h-5 w-5" />
              </ButtonLink>
              <ButtonLink href="/sign-in" size="lg" variant="secondary">
                I have an account
              </ButtonLink>
            </div>
            <div className="mt-6 rounded-2xl border border-gold-500/30 bg-gold-500/5 p-4">
              <p className="text-sm font-bold text-gold-400">Judging or just curious? Try it in one tap — no sign-up.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={startDemoAction}>
                  <input type="hidden" name="kind" value="learner" />
                  <SubmitButton size="sm" pendingText="Setting up…">
                    Try as a learner
                  </SubmitButton>
                </form>
                <form action={startDemoAction}>
                  <input type="hidden" name="kind" value="teacher" />
                  <SubmitButton size="sm" variant="secondary" pendingText="Setting up…">
                    Try as a teacher
                  </SubmitButton>
                </form>
              </div>
              <p className="mt-2 text-xs text-ink-400">A fresh private demo account each time, deleted after 24 hours.</p>
            </div>
            <p className="mt-6 text-sm text-ink-400">Language preference: English · Shona · Ndebele (lessons in English first)</p>
          </div>

          <div className="surface surface-glow p-6">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold-400">Choose a subject</p>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-indigo-glow/25 bg-night-800/80 p-5">
                <PiIcon className="h-9 w-9 text-cyan-glow" />
                <p className="mt-3 font-bold text-white">Mathematics</p>
                <p className="text-xs text-ink-300">Build skills, solve confidently</p>
                <p className="mt-3 text-[11px] font-semibold text-ok">Linear equations — live</p>
              </div>
              <div className="rounded-2xl border border-cyan-glow/40 bg-night-800/80 p-5">
                <AtomIcon className="h-9 w-9 text-cyan-glow" />
                <p className="mt-3 font-bold text-white">Physics</p>
                <p className="text-xs text-ink-300">Explore concepts, master problems</p>
                <p className="mt-3 text-[11px] font-semibold text-ok">Newton&apos;s Second Law — live</p>
              </div>
            </div>
            <ol className="mt-6 grid grid-cols-4 gap-2 text-center text-[11px] font-semibold text-ink-300">
              {["Diagnose", "Teach", "Practise", "Verify"].map((s, i) => (
                <li key={s} className="rounded-xl bg-night-800/70 px-1 py-2">
                  <span className="block text-base text-cyan-glow">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-t border-indigo-glow/15 bg-night-900/50">
          <ul className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-3">
                <Icon className="h-7 w-7 shrink-0 text-cyan-glow" />
                <div>
                  <p className="font-bold text-white">{title}</p>
                  <p className="mt-1 text-sm text-ink-300">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="pb-6">
        <div className="zim-ribbon h-1 w-full" aria-hidden />
        <div className="mx-auto mt-4 flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 text-xs text-ink-400">
          <span>NEXORA · Built for Zimbabwe 🇿🇼</span>
          <Link href="/privacy" className="focus-ring rounded hover:text-white">
            Privacy notice
          </Link>
        </div>
      </footer>
    </div>
  );
}
