import { ButtonLink } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <LogoMark className="h-12 w-12" />
      <h1 className="text-2xl font-extrabold text-white">We couldn&apos;t find that page</h1>
      <p className="max-w-sm text-ink-300">It may have moved, or the link is incomplete.</p>
      <ButtonLink href="/dashboard">Go to my dashboard</ButtonLink>
    </div>
  );
}
