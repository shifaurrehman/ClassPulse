import Link from "next/link";
import { ArrowRightIcon, CircleCheckIcon } from "lucide-react";

import {
  ANNUAL_MONTHS_BILLED,
  CURRENCY,
  formatPkr,
  MAX_SEATS,
  PLAN_PRESETS,
  planPrice,
  PRICE_PER_STUDENT,
  TRIAL_DAYS,
  type PlanPreset,
} from "@classpulse/shared";

import { SIGNUP_HREF, SiteFooter, SiteNav } from "@/components/landing/site-chrome";
import { Button } from "@/components/ui/button";

/** Public pricing page (issue #43). Every displayed number is derived from
 *  packages/shared/src/billing.ts — imported, never hardcoded — so the page
 *  cannot drift from billed reality. Messaging per PRICING_STRATEGY.md; no
 *  competitor-relative claims (that narrative is ticket #50). Fully
 *  server-rendered; the only client island is the shared theme toggle. */

const MONTHS_FREE = 12 - ANNUAL_MONTHS_BILLED;

/** Largest preset (Growth) anchors the annual example — doc's worked example. */
const ANNUAL_EXAMPLE = PLAN_PRESETS.reduce((largest, preset) =>
  preset.seats > largest.seats ? preset : largest,
);

const EXAMPLES = [
  { students: 60, plan: "Custom (exact sizing)", price: formatPkr(planPrice(60, "monthly")) + " / month" },
  {
    students: PLAN_PRESETS[1].seats,
    plan: PLAN_PRESETS[1].name,
    price: formatPkr(planPrice(PLAN_PRESETS[1].seats, "monthly")) + " / month",
  },
  { students: 300, plan: "Custom (exact sizing)", price: formatPkr(planPrice(300, "monthly")) + " / month" },
  {
    students: ANNUAL_EXAMPLE.seats,
    plan: `${ANNUAL_EXAMPLE.name}, billed annually`,
    price: formatPkr(planPrice(ANNUAL_EXAMPLE.seats, "annual")) + " / year",
  },
] as const;

/** PRICING_STRATEGY.md §Included — verbatim scope, nothing deferred. */
const INCLUDED = [
  "School, class, student, and teacher setup",
  "Teacher invitations and class assignments",
  "Daily student attendance from mobile",
  "Principal attendance overview, correction, and basic attendance history",
  "Web and mobile access for the supported roles",
] as const;

export function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <SiteNav />
      <main className="flex-1">
        <PricingHero />
        <PlanCards />
        <AnnualBand />
        <WorkedExamples />
        <IncludedList />
        <TrialBand />
        <FinePrint />
      </main>
      <SiteFooter />
    </div>
  );
}

function PricingHero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      {/* Ambient emerald glows + architectural grid (landing-hero treatment) */}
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

      <div className="relative z-[1] mx-auto max-w-3xl px-6 py-16 text-center sm:px-8 lg:py-20">
        <span className="mb-4.5 inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3 py-[5px] text-xs font-semibold text-brand-text">
          <span className="size-1.5 rounded-full bg-brand" />
          Pricing
        </span>
        <h1 className="font-display text-[34px] font-bold leading-[1.16] tracking-tight text-ink-primary sm:text-[40px]">
          One rate: {formatPkr(PRICE_PER_STUDENT)} per student, per month.
        </h1>
        <p className="mx-auto mt-4 max-w-[56ch] text-[15px] leading-relaxed text-ink-secondary sm:text-base">
          No packages to game and no feature tiers to decode. Pre-sized bundles
          give you a fixed invoice, custom plans charge exactly for your
          enrollment — and the rate is the same either way. Annual billing buys
          12 months for the price of {ANNUAL_MONTHS_BILLED}, and every school
          starts with a {TRIAL_DAYS}-day free trial.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Button
            asChild
            size="lg"
            className="h-11 gap-2 px-5.5 text-sm transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <Link href={SIGNUP_HREF}>
              Start free — {TRIAL_DAYS} days
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="h-11 px-5 text-sm">
            <Link href="/#product">See the product</Link>
          </Button>
        </div>

        <div className="tabular mt-8 flex flex-wrap justify-center gap-2 text-xs text-ink-secondary">
          <span className="rounded-full border border-line bg-surface px-3.5 py-1.5 font-medium">
            students × {PRICE_PER_STUDENT}, monthly
          </span>
          <span className="rounded-full border border-line bg-surface px-3.5 py-1.5 font-medium">
            × {ANNUAL_MONTHS_BILLED} months if annual
          </span>
          <span className="rounded-full border border-line bg-surface px-3.5 py-1.5 font-medium">
            {MONTHS_FREE} months free, every plan
          </span>
        </div>
      </div>
    </section>
  );
}

function PlanCards() {
  return (
    <section aria-labelledby="plans-heading" className="mx-auto max-w-6xl px-6 py-16 sm:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <h2
          id="plans-heading"
          className="font-display text-[26px] font-bold tracking-tight text-ink-primary sm:text-[30px]"
        >
          Pick a size — the rate never changes
        </h2>
        <p className="mt-2.5 text-[15px] leading-relaxed text-ink-secondary">
          Packages are pre-sized bundles for a fixed, predictable invoice;
          custom plans charge exactly for the students you have. No choice can
          overpay.
        </p>
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PLAN_PRESETS.map((preset) => (
          <PlanCard key={preset.id} preset={preset} />
        ))}
        <CustomCard />
      </div>

      <p className="tabular mt-6 text-center text-[12.5px] text-ink-muted">
        Every plan, every cycle: {CURRENCY} {PRICE_PER_STUDENT}.00 per student —
        no package discount, no package penalty.
      </p>
    </section>
  );
}

function PlanCard({ preset }: { preset: PlanPreset }) {
  return (
    <div className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-card">
      <h3 className="text-[15px] font-semibold text-ink-primary">{preset.name}</h3>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="tabular font-display text-[26px] font-bold tracking-tight text-ink-primary">
          {formatPkr(planPrice(preset.seats, "monthly"))}
        </span>
        <span className="text-[12.5px] text-ink-muted">/ month</span>
      </div>
      <p className="tabular mt-1.5 text-[13px] text-ink-secondary">
        Covers up to {preset.seats.toLocaleString("en-PK")} students
      </p>
      <p className="tabular mt-3 rounded-lg bg-subtle px-3 py-2 text-[12.5px] leading-relaxed text-ink-secondary">
        {formatPkr(planPrice(preset.seats, "annual"))} / year billed annually —{" "}
        {MONTHS_FREE} months free
      </p>
      <div className="mt-auto pt-5">
        <Button asChild size="lg" className="h-10 w-full text-[13px]">
          <Link href={SIGNUP_HREF}>Start with {preset.name}</Link>
        </Button>
      </div>
    </div>
  );
}

function CustomCard() {
  return (
    <div className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-card">
      <h3 className="text-[15px] font-semibold text-ink-primary">Custom</h3>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="tabular font-display text-[26px] font-bold tracking-tight text-ink-primary">
          {formatPkr(PRICE_PER_STUDENT)}
        </span>
        <span className="text-[12.5px] text-ink-muted">× your enrollment</span>
      </div>
      <p className="tabular mt-1.5 text-[13px] text-ink-secondary">
        Any size up to {MAX_SEATS.toLocaleString("en-PK")} students
      </p>
      <p className="tabular mt-3 rounded-lg bg-subtle px-3 py-2 text-[12.5px] leading-relaxed text-ink-secondary">
        Same {MONTHS_FREE} months free when billed annually — {ANNUAL_MONTHS_BILLED}{" "}
        payments a year
      </p>
      <div className="mt-auto pt-5">
        <Button asChild size="lg" className="h-10 w-full text-[13px]">
          <Link href={SIGNUP_HREF}>Start with Custom</Link>
        </Button>
      </div>
    </div>
  );
}

function AnnualBand() {
  return (
    <section aria-label="Annual billing" className="mx-auto max-w-6xl px-6 sm:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-10 text-center shadow-card sm:px-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 [background:radial-gradient(80%_120%_at_50%_0%,var(--brand-soft),transparent_70%)]"
        />
        <h2 className="relative font-display text-[24px] font-bold tracking-tight text-ink-primary sm:text-[28px]">
          Pay for {ANNUAL_MONTHS_BILLED} months, use for 12.
        </h2>
        <p className="tabular relative mx-auto mt-3 max-w-[56ch] text-[15px] leading-relaxed text-ink-secondary">
          Every plan can be billed annually. For example, {ANNUAL_EXAMPLE.name}{" "}
          covers {ANNUAL_EXAMPLE.seats} students for{" "}
          {formatPkr(planPrice(ANNUAL_EXAMPLE.seats, "annual"))} a year instead
          of {formatPkr(planPrice(ANNUAL_EXAMPLE.seats, "monthly") * 12)} paid
          month-to-month — {MONTHS_FREE} months free.
        </p>
      </div>
    </section>
  );
}

function WorkedExamples() {
  return (
    <section
      id="examples"
      aria-labelledby="examples-heading"
      className="mt-16 border-y border-line bg-subtle/60"
    >
      <div className="mx-auto max-w-6xl px-6 py-16 sm:px-8">
        <div className="max-w-2xl">
          <h2
            id="examples-heading"
            className="font-display text-[26px] font-bold tracking-tight text-ink-primary sm:text-[30px]"
          >
            What you&apos;d pay
          </h2>
          <p className="tabular mt-2.5 text-[15px] leading-relaxed text-ink-secondary">
            The arithmetic is always students × {PRICE_PER_STUDENT} — a package
            fixes the invoice, custom charges exactly.
          </p>
        </div>

        <div className="mt-8 overflow-hidden rounded-xl border border-line bg-surface shadow-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-subtle/60 text-left text-[11px] tracking-wider text-ink-muted uppercase">
                <th scope="col" className="px-4 py-3 font-medium">
                  Your school
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Plan
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  You pay
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {EXAMPLES.map((row) => (
                <tr key={row.students}>
                  <td className="tabular px-4 py-3.5 font-medium text-ink-primary">
                    {row.students} students
                  </td>
                  <td className="px-4 py-3.5 text-ink-secondary">{row.plan}</td>
                  <td className="tabular px-4 py-3.5 text-right font-semibold text-ink-primary">
                    {row.price}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function IncludedList() {
  return (
    <section
      id="included"
      aria-labelledby="included-heading"
      className="mx-auto max-w-6xl px-6 py-16 sm:px-8"
    >
      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h2
            id="included-heading"
            className="font-display text-[26px] font-bold tracking-tight text-ink-primary sm:text-[30px]"
          >
            What&apos;s included
          </h2>
          <p className="mt-2.5 max-w-[46ch] text-[15px] leading-relaxed text-ink-secondary">
            One rate, everything you need to run daily attendance — for every
            account on your staff.
          </p>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2">
          {INCLUDED.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2.5 rounded-xl border border-line bg-surface p-4 shadow-card"
            >
              <CircleCheckIcon
                aria-hidden="true"
                className="mt-0.5 size-4.5 shrink-0 text-brand-text"
              />
              <span className="text-[13.5px] leading-relaxed text-ink-primary">{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function TrialBand() {
  return (
    <section aria-labelledby="trial-heading" className="mx-auto max-w-6xl px-6 pb-14 pt-2 sm:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-12 text-center shadow-card sm:px-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 [background:radial-gradient(80%_120%_at_50%_0%,var(--brand-soft),transparent_70%)]"
        />
        <h2
          id="trial-heading"
          className="relative font-display text-[26px] font-bold tracking-tight text-ink-primary sm:text-[30px]"
        >
          Start with a <span className="tabular">{TRIAL_DAYS}</span>-day free trial.
        </h2>
        <p className="relative mx-auto mt-3 max-w-[46ch] text-[15px] leading-relaxed text-ink-secondary">
          No card required — set up your school, invite your teachers, and see
          real attendance before you pay anything.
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

function FinePrint() {
  return (
    <p className="tabular mx-auto mb-12 max-w-3xl px-6 text-center text-xs leading-relaxed text-ink-muted sm:px-8">
      Prices in {CURRENCY} · applicable taxes, if any, are additional ·
      principals, vice principals, and teachers are included at no extra charge
      · one campus per school · invoices are paid by bank transfer or cash.
    </p>
  );
}
