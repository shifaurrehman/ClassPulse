import Link from "next/link";

import { SUPPORT_EMAIL } from "@classpulse/shared";

import { SegmentedThemeToggle } from "@/components/auth/segmented-theme-toggle";
import { Button } from "@/components/ui/button";

/** Shared marketing chrome for the public pages (landing #42, pricing #43):
 *  top nav + footer on the Ivy Emerald & Warm Stone tokens. The only client
 *  island is the auth SegmentedThemeToggle. Footer anchors are page-absolute
 *  ("/#product") so they work from either page. */

export const SIGNUP_HREF = "/login?mode=signup" as const;

export function SiteNav() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4 sm:px-8">
        <Link
          href="/"
          aria-label="ClassPulse home"
          className="flex items-center gap-2.5 text-[18px] font-bold tracking-tight text-ink-primary"
        >
          <span className="grid size-8 place-items-center rounded-[9px] border border-brand/30 bg-brand-soft">
            <span className="size-[7px] rounded-full bg-brand shadow-[0_0_10px_var(--brand-primary)]" />
          </span>
          ClassPulse
        </Link>

        <div className="flex items-center gap-2.5 sm:gap-3.5">
          <Link
            href="/pricing"
            className="hidden rounded-lg px-3 py-2 text-[13.5px] font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink-primary sm:block"
          >
            Pricing
          </Link>
          <Link
            href="/login"
            className="hidden rounded-lg px-3 py-2 text-[13.5px] font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink-primary sm:block"
          >
            Sign in
          </Link>
          <SegmentedThemeToggle />
          <Button asChild size="lg" className="h-9 px-4 text-[13px]">
            <Link href={SIGNUP_HREF}>Get started</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  // Server-side read of the same public env the Settings section uses (#49).
  const raw = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP?.trim();
  const supportWhatsApp = raw && /^\d{8,15}$/.test(raw) ? raw : null;
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-10 sm:px-8 md:flex-row md:items-start md:justify-between">
        <div className="max-w-xs">
          <div className="flex items-center gap-2.5 text-[15px] font-bold tracking-tight text-ink-primary">
            <span className="grid size-7 place-items-center rounded-[8px] border border-brand/30 bg-brand-soft">
              <span className="size-[6px] rounded-full bg-brand" />
            </span>
            ClassPulse
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
            School attendance, effortlessly taken. Built for schools and
            tuition centres.
          </p>
        </div>

        {/* Public-route links; more drop in as their routes ship (#42's
            no-dead-links rule). */}
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
            <li>
              <Link
                href="/pricing"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                Pricing
              </Link>
            </li>
            <li>
              <Link
                href="/#product"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                The product
              </Link>
            </li>
            <li>
              <Link
                href="/#how-it-works"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                How it works
              </Link>
            </li>
            <li>
              <Link
                href="/install"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                Install the app
              </Link>
            </li>
            <li>
              <Link
                href="/privacy"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                Privacy
              </Link>
            </li>
            <li>
              <Link
                href="/terms"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                Terms
              </Link>
            </li>
            <li>
              <Link
                href="/demo"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                Demo school
              </Link>
            </li>
            <li>
              <Link
                href="/login"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                Sign in
              </Link>
            </li>
            {/* #49: the support channel — WhatsApp when configured, email
                always. Public identifier env, same as Settings. */}
            <li>
              <a
                href={
                  supportWhatsApp
                    ? `https://wa.me/${supportWhatsApp}`
                    : `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("ClassPulse support")}`
                }
                target={supportWhatsApp ? "_blank" : undefined}
                rel={supportWhatsApp ? "noopener noreferrer" : undefined}
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                Contact
              </a>
            </li>
            <li>
              <Link href={SIGNUP_HREF} className="font-semibold text-brand-text hover:underline">
                Create account
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      <div className="border-t border-line">
        <div className="tabular mx-auto flex max-w-6xl px-6 py-5 text-xs text-ink-muted sm:px-8">
          <span>© 2026 ClassPulse. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
