import type { ReactNode } from "react";

import { SiteFooter, SiteNav } from "@/components/landing/site-chrome";

/** Shared prose shell for the public legal pages (issues #45 / #46): the
 *  marketing chrome around a single calm article column on the tokens.
 *  Fully server-rendered — the only client island remains the theme toggle. */

export interface LegalSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export function LegalShell({
  eyebrow,
  title,
  updated,
  children,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <SiteNav />
      <main className="flex-1">
        <article className="mx-auto max-w-3xl px-6 py-14 sm:px-8 lg:py-16">
          <span className="mb-4.5 inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3 py-[5px] text-xs font-semibold text-brand-text">
            <span className="size-1.5 rounded-full bg-brand" />
            {eyebrow}
          </span>
          <h1 className="font-display text-[32px] font-bold leading-[1.16] tracking-tight text-ink-primary">
            {title}
          </h1>
          <p className="tabular mt-2 text-xs text-ink-muted">Last updated {updated}</p>
          <div className="mt-9 flex flex-col gap-9">{children}</div>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

export function LegalSection({ heading, paragraphs, bullets }: LegalSection) {
  return (
    <section>
      <h2 className="font-display text-[18px] font-semibold tracking-tight text-ink-primary">
        {heading}
      </h2>
      {paragraphs?.map((paragraph) => (
        <p key={paragraph} className="mt-2.5 text-[13.5px] leading-relaxed text-ink-secondary">
          {paragraph}
        </p>
      ))}
      {bullets ? (
        <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-ink-secondary marker:text-ink-muted">
          {bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
