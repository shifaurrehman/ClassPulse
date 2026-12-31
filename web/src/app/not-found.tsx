import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found · ClassPulse" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-canvas px-6 text-center">
      <p className="font-display text-sm font-semibold tracking-[0.14em] text-brand-text uppercase">
        404
      </p>
      <h1 className="font-display max-w-md text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
        This page isn&apos;t part of your school day.
      </h1>
      <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
        The page you were looking for doesn&apos;t exist, moved, or belongs to a
        school workspace you&apos;d need to sign in for.
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg" className="h-10 px-5 text-sm">
          <Link href="/">Go to the homepage</Link>
        </Button>
        <Button asChild variant="outline" size="lg" className="h-10 px-5 text-sm">
          <Link href="/demo">Try the demo school</Link>
        </Button>
      </div>
    </main>
  );
}
