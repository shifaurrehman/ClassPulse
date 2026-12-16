import Link from "next/link";
import {
  ArrowRightIcon,
  ChartColumnIcon,
  CircleCheckIcon,
  ClipboardCheckIcon,
  SchoolIcon,
  TimerIcon,
} from "lucide-react";

import { cn } from "cn";

import { SegmentedThemeToggle } from "@/components/auth/segmented-theme-toggle";
import { CoreLoop } from "@/components/landing/core-loop";
import { ProductPreviews } from "@/components/landing/product-previews";
import { Button } from "@/components/ui/button";

/** Public landing (issue #42). Server-rendered on the Ivy Emerald & Warm
 *  Stone tokens; the only client island is the reused auth theme toggle.
 *  Messaging per audit §4.5 — time-to-value, facts only (PKR 10 / 30-day
 *  trial from packages/shared billing constants), no competitive claims.
 *  Ambient glow/grid treatment mirrors the auth showcase (PRs #35–#37) so
 *  landing → login reads as one product. */

/** Marketing-hero card shadow — the sanctioned exception to flat elevation
 *  (see login-showcase); app surfaces keep shadow-card. */
const HERO_SHADOW =
  "shadow-[0_20px_45px_rgba(28,25,23,0.08)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)]";

const SIGNUP_HREF = "/login?mode=signup" as const;

const VALUE_PROPS = [
  {
    icon: TimerIcon,
    title: "Set up in 15 minutes",
    sub: "Create your school, add classes and students, and invite your teachers — the academic year starts itself. No training sessions, no IT setup.",
  },
  {
    icon: ClipboardCheckIcon,
    title: "Roll call in seconds",
    sub: "Teachers open their class and tap through the roster on any phone or browser. Every submission locks itself, with a timestamp.",
  },
  {
    icon: ChartColumnIcon,
    title: "The whole day, at a glance",
    sub: "Watch submitted classes fill in through the day, catch at-risk students early, and export audit-ready CSV or PDF reports.",
  },
] as const;

/** Hero illustration: the school day filling in (static — the design system
 *  reserves animate-ping for genuinely real-time data). */
const SUBMISSIONS = [
  { initials: "FN", klass: "Grade 5 - A", teacher: "Fatima Noor", time: "08:42" },
  { initials: "AH", klass: "Grade 6 - B", teacher: "Ali Hamza", time: "08:57" },
  { initials: "ML", klass: "Grade 7 - A", teacher: "Morgan Lee", time: null },
] as const;

export function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <LandingNav />
      <main className="flex-1">
        <Hero />
        <ValueTrio />
        <ProductPreviews />
        <CoreLoop />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}

function LandingNav() {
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

function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      {/* Ambient emerald glows + architectural grid (auth-showcase treatment) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle at 18% 22%, rgba(5, 150, 105, 0.12), transparent 48%), radial-gradient(circle at 85% 85%, rgba(5, 150, 105, 0.07), transparent 45%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundSize: "36px 36px",
          backgroundImage:
            "linear-gradient(to right, rgba(128, 128, 128, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(128, 128, 128, 0.05) 1px, transparent 1px)",
          maskImage: "radial-gradient(ellipse at center, black 40%, transparent 85%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 40%, transparent 85%)",
        }}
      />

      <div className="relative z-[1] mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
        <div>
          <span className="mb-4.5 inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3 py-[5px] text-xs font-semibold text-brand-text">
            <span className="size-1.5 rounded-full bg-brand" />
            Attendance for schools &amp; tuition centres
          </span>
          <h1 className="font-display text-[34px] font-bold leading-[1.16] tracking-tight text-ink-primary sm:text-[40px] lg:text-[44px]">
            Attendance your teachers will actually submit.
          </h1>
          <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-ink-secondary sm:text-base">
            ClassPulse is the attendance system your whole school can run on.
            Set up in 15 minutes — no training, no IT. Teachers mark the roll in
            seconds from any phone, and you see every class, every day.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              asChild
              size="lg"
              className="h-11 gap-2 px-5.5 text-sm transition-transform hover:-translate-y-0.5 active:translate-y-0"
            >
              <Link href={SIGNUP_HREF}>
                Start free — 30 days
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-11 px-5 text-sm">
              <Link href="#product">See the product</Link>
            </Button>
          </div>

          <div className="tabular mt-6 flex flex-wrap gap-2 text-xs text-ink-secondary">
            <span className="rounded-full border border-line bg-surface px-3 py-1.5">
              PKR 10 per student / month
            </span>
            <span className="rounded-full border border-line bg-surface px-3 py-1.5">
              30-day free trial
            </span>
            <span className="rounded-full border border-line bg-surface px-3 py-1.5">
              No card required
            </span>
          </div>
        </div>

        <HeroPreview />
      </div>
    </section>
  );
}

function HeroPreview() {
  return (
    <div aria-hidden="true" className={cn("rounded-2xl border border-line bg-surface p-5", HERO_SHADOW)}>
      <div className="mb-4 flex items-center justify-between border-b border-line pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg border border-line bg-subtle text-brand-text">
            <SchoolIcon className="size-4" />
          </span>
          <span className="flex flex-col">
            <span className="text-[13.5px] font-semibold text-ink-primary">Demo Valley School</span>
            <span className="text-[11.5px] text-ink-muted">Morning roll call</span>
          </span>
        </div>
        <span className="tabular inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand-text">
          <span className="size-1.5 rounded-full bg-brand" />
          11 / 12 submitted
        </span>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-[10px] border border-line bg-subtle px-3 py-2.5">
          <div className="text-[11px] text-ink-muted">Attendance</div>
          <div className="tabular mt-[3px] text-lg font-bold text-brand-text">96.4%</div>
        </div>
        <div className="rounded-[10px] border border-line bg-subtle px-3 py-2.5">
          <div className="text-[11px] text-ink-muted">Classes marked</div>
          <div className="tabular mt-[3px] text-lg font-bold text-ink-primary">11 / 12</div>
        </div>
        <div className="rounded-[10px] border border-line bg-subtle px-3 py-2.5">
          <div className="text-[11px] text-ink-muted">Below 90%</div>
          <div className="tabular mt-[3px] text-lg font-bold text-status-pending-text">3</div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {SUBMISSIONS.map((row) => (
          <div
            key={row.klass}
            className="flex items-center justify-between rounded-lg bg-subtle px-2.5 py-1.5 text-[12.5px]"
          >
            <span className="flex min-w-0 items-center gap-2 font-medium text-ink-primary">
              <span className="grid size-[22px] shrink-0 place-items-center rounded-md border border-line bg-surface text-[10px] font-semibold text-ink-secondary">
                {row.initials}
              </span>
              <span className="truncate">
                {row.klass} · {row.teacher}
              </span>
            </span>
            {row.time ? (
              <span className="tabular flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-brand-text">
                <CircleCheckIcon aria-hidden="true" className="size-3.5" />
                {row.time}
              </span>
            ) : (
              <span className="shrink-0 text-[11px] font-semibold text-status-pending-text">
                Pending
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ValueTrio() {
  return (
    <section aria-label="Why ClassPulse" className="mx-auto max-w-6xl px-6 py-14 sm:px-8 lg:py-16">
      <div className="grid gap-4 md:grid-cols-3">
        {VALUE_PROPS.map(({ icon: Icon, title, sub }) => (
          <div key={title} className="rounded-xl border border-line bg-surface p-5 shadow-card">
            <span className="grid size-9 place-items-center rounded-[10px] border border-brand/30 bg-brand-soft text-brand-text">
              <Icon aria-hidden="true" className="size-4.5" />
            </span>
            <h3 className="mt-4 text-[15px] font-semibold text-ink-primary">{title}</h3>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-secondary">{sub}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section aria-labelledby="cta-heading" className="mx-auto max-w-6xl px-6 pb-20 pt-2 sm:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-12 text-center shadow-card sm:px-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 [background:radial-gradient(80%_120%_at_50%_0%,var(--brand-soft),transparent_70%)]"
        />
        <h2
          id="cta-heading"
          className="relative font-display text-[26px] font-bold tracking-tight text-ink-primary sm:text-[30px]"
        >
          Ready to see every class, every day?
        </h2>
        <p className="relative mx-auto mt-3 max-w-[46ch] text-[15px] leading-relaxed text-ink-secondary">
          Set up your school in 15 minutes — your first{" "}
          <span className="tabular">30</span> days are free.
        </p>
        <div className="relative mt-7 flex flex-wrap items-center justify-center gap-x-4 gap-y-3">
          <Button
            asChild
            size="lg"
            className="h-11 gap-2 px-5.5 text-sm transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <Link href={SIGNUP_HREF}>
              Create your school workspace
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </Button>
          <span className="text-sm text-ink-secondary">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-brand-text transition-colors hover:underline"
            >
              Sign in
            </Link>
          </span>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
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

        {/* In-page anchors + auth links only — /pricing (#43), /install (#44)
            and the demo school (#51) drop into this list when their routes
            exist (issue #42: no dead links). */}
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
            <li>
              <a
                href="#product"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                The product
              </a>
            </li>
            <li>
              <a
                href="#how-it-works"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                How it works
              </a>
            </li>
            <li>
              <Link
                href="/login"
                className="text-ink-secondary transition-colors hover:text-ink-primary"
              >
                Sign in
              </Link>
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
