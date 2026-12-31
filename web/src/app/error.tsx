"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";

/**
 * Root client error boundary — a runtime error anywhere renders this instead
 * of Next's unstyled default. In production `digest` is the deployment's
 * error id (safe to share in a support message); the error itself is logged
 * to the browser console for dev.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-canvas px-6 text-center">
      <p className="font-display text-sm font-semibold tracking-[0.14em] text-pulse-text uppercase">
        Something interrupted the roll call
      </p>
      <h1 className="font-display max-w-md text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
        This screen hit an unexpected error.
      </h1>
      <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
        Your attendance data is safe — submissions are written atomically, so
        nothing is half-saved. Try the screen again, or sign back in if it
        keeps happening.
        {error.digest ? (
          <span className="tabular mt-2 block text-xs text-ink-muted">
            Error reference: {error.digest}
          </span>
        ) : null}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Button size="lg" className="h-10 px-5 text-sm" onClick={reset}>
          Try again
        </Button>
        <Button asChild variant="outline" size="lg" className="h-10 px-5 text-sm">
          <a href="/login">Back to sign in</a>
        </Button>
      </div>
    </main>
  );
}
