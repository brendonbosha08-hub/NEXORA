import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <Link href="/" className="focus-ring inline-block rounded-lg">
        <Logo />
      </Link>
      <h1 className="mt-8 text-3xl font-extrabold text-white">Privacy notice (pilot)</h1>
      <p className="mt-2 text-sm text-gold-400">Draft for the NEXORA pilot — to be reviewed before public launch.</p>
      <div className="prose-nexora mt-6 space-y-4">
        <p><strong>What we collect.</strong> Your first name, a username, a password (stored only as a secure hash), your age group, your form, language and study preferences, and the answers you give while learning. If you are under 16, the name of the parent or guardian who agreed.</p>
        <p><strong>What we don&apos;t collect.</strong> No phone number, email address, school, exact date of birth or location is needed to use NEXORA.</p>
        <p><strong>Why.</strong> To teach you: to find gaps, choose your next lesson, and show your progress with the evidence behind it.</p>
        <p><strong>Who sees it.</strong> You. NEXORA does not sell or share your data. Data is stored in a managed PostgreSQL database (Neon) and the app runs on Vercel.</p>
        <p><strong>AI.</strong> This pilot release does not send your answers to any AI model. When AI tutoring is added, we will update this notice before it is used.</p>
        <p><strong>Your choices.</strong> You can update your details in Settings. Data download and account deletion will be self-service in the next release.</p>
      </div>
    </div>
  );
}
