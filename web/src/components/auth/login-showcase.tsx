import { SchoolIcon } from "lucide-react";

import { cn } from "cn";

/** Marketing-hero card shadow from the mocks (sanctioned exception to flat
 *  elevation; app surfaces keep shadow-card). */
const HERO_SHADOW =
  "shadow-[0_20px_45px_rgba(28,25,23,0.08)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)]";

const SIGNIN_COPY = {
  eyebrow: "School Attendance & Analytics",
  title: "Real-time attendance clarity for every classroom.",
  desc: "Track daily student and staff attendance, identify at-risk trends early, and export audit-ready reports across your entire school.",
  footer: ["Multi-tenant Row-Level Security", "Timezone-aware attendance logs"] as const,
};

const SIGNUP_COPY = {
  eyebrow: "Get Started in 60 Seconds",
  title: "Launch your school’s attendance workspace.",
  desc: "Create your account to set up a new school as Principal, or accept an email invitation to join your school’s faculty team.",
  footer: ["Free workspace setup", "Role-based access for Principals & Teachers"] as const,
};

const JOURNEY_STEPS = [
  {
    n: 1,
    current: true,
    title: "Create your ClassPulse account",
    sub: "Set your display name and secure sign-in credentials.",
  },
  {
    n: 2,
    current: false,
    title: "Create or join a School",
    sub: "Start a new institution workspace or accept a Principal’s invite.",
  },
  {
    n: 3,
    current: false,
    title: "Track daily attendance & reports",
    sub: "Mark roll calls in seconds and export CSV/PDF summaries.",
  },
] as const;

/** Left panel of the redesigned /login — static marketing showcase over the
 *  Ivy Emerald & Warm Stone tokens (mocks: login.html / sigup.html, mapped
 *  per the design system). The "Live Sync" dot is intentionally STATIC: the
 *  design system reserves animate-ping for genuinely real-time data, and
 *  this preview is an illustration. Numbers use .tabular per the system. */
export function LoginShowcase({ variant = "signin" }: { variant?: "signin" | "signup" }) {
  const copy = variant === "signup" ? SIGNUP_COPY : SIGNIN_COPY;

  return (
    <section
      aria-hidden="true"
      className="relative hidden overflow-hidden border-r border-line bg-subtle lg:flex lg:flex-col lg:justify-between lg:px-13 lg:py-9"
    >
      {/* Ambient emerald glows + architectural grid (masked) */}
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
        className="pointer-events-none absolute inset-0 opacity-100"
        style={{
          backgroundSize: "36px 36px",
          backgroundImage:
            "linear-gradient(to right, rgba(128, 128, 128, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(128, 128, 128, 0.05) 1px, transparent 1px)",
          maskImage: "radial-gradient(ellipse at center, black 40%, transparent 85%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 40%, transparent 85%)",
        }}
      />

      {/* Brand */}
      <div className="relative z-[1] flex items-center gap-2.5 text-[18px] font-bold tracking-tight text-ink-primary">
        <span className="grid size-8 place-items-center rounded-[9px] border border-brand/30 bg-brand-soft">
          <span className="size-[7px] rounded-full bg-brand shadow-[0_0_10px_var(--brand-primary)]" />
        </span>
        ClassPulse
      </div>

      {/* Headline + hero card — my-auto (vertical only, like the mock's
       *  `margin: auto 0`) keeps the column LEFT-ALIGNED at the panel padding. */}
      <div className="relative z-[1] my-auto w-full max-w-[500px]">
        <span className="mb-4.5 inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3 py-[5px] text-xs font-semibold text-brand-text">
          {variant === "signin" && <span className="size-1.5 rounded-full bg-brand" />}
          {copy.eyebrow}
        </span>
        <h1 className="font-display mb-3.5 text-[34px] font-bold leading-[1.18] tracking-tight text-ink-primary">
          {copy.title}
        </h1>
        <p
          className={cn(
            "max-w-[46ch] text-[15px] leading-relaxed text-ink-secondary",
            variant === "signup" ? "mb-[30px]" : "mb-8",
          )}
        >
          {copy.desc}
        </p>

        {variant === "signin" ? <PreviewCard /> : <JourneyCard />}
      </div>

      {/* Footer chips */}
      <div className="relative z-[1] flex items-center justify-between text-xs text-ink-muted">
        <span>{copy.footer[0]}</span>
        <span>{copy.footer[1]}</span>
      </div>
    </section>
  );
}

/** Sign-in hero: the live product preview (illustration). */
function PreviewCard() {
  return (
    <div className={cn("rounded-2xl border border-line bg-surface p-5", HERO_SHADOW)}>
      <div className="mb-4 flex items-center justify-between border-b border-line pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg border border-line bg-subtle text-brand-text">
            <SchoolIcon className="size-4" />
          </span>
          <span className="flex flex-col">
            <span className="text-[13.5px] font-semibold text-ink-primary">
              Demo Valley School
            </span>
            <span className="text-[11.5px] text-ink-muted">Morning Roll Call · Active</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand-text">
          <span className="size-1.5 rounded-full bg-brand" />
          Live Sync
        </span>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-[10px] border border-line bg-subtle px-3 py-2.5">
          <div className="text-[11px] text-ink-muted">Attendance</div>
          <div className="tabular mt-[3px] text-lg font-bold text-brand-text">96.4%</div>
        </div>
        <div className="rounded-[10px] border border-line bg-subtle px-3 py-2.5">
          <div className="text-[11px] text-ink-muted">Classes Marked</div>
          <div className="tabular mt-[3px] text-lg font-bold text-ink-primary">12 / 12</div>
        </div>
        <div className="rounded-[10px] border border-line bg-subtle px-3 py-2.5">
          <div className="text-[11px] text-ink-muted">Below 90%</div>
          <div className="tabular mt-[3px] text-lg font-bold text-status-pending-text">3</div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {[
          { initials: "FN", name: "Fatima Noor", klass: "Grade 6 - B" },
          { initials: "AH", name: "Ali Hamza", klass: "Grade 6 - B" },
        ].map((student) => (
          <div
            key={student.initials}
            className="flex items-center justify-between rounded-lg bg-subtle px-2.5 py-1.5 text-[12.5px]"
          >
            <span className="flex items-center gap-2 font-medium text-ink-primary">
              <span className="grid size-[22px] place-items-center rounded-md border border-line bg-surface text-[10px] font-semibold text-ink-secondary">
                {student.initials}
              </span>
              {student.name} · {student.klass}
            </span>
            <span className="text-[11px] font-semibold text-brand-text">100% Present</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Sign-up hero: the 3-step onboarding journey (step 1 highlighted — the
 *  account the user is creating IS step 1; static illustration). */
function JourneyCard() {
  return (
    <div className={cn("flex flex-col gap-3 rounded-2xl border border-line bg-surface p-5", HERO_SHADOW)}>
      <div className="flex items-center justify-between border-b border-line pb-3 text-xs font-semibold text-ink-secondary">
        <span>Workspace Onboarding</span>
        <span className="rounded-full bg-brand-soft px-2.5 py-[3px] text-[11px] text-brand-text">
          3 quick steps
        </span>
      </div>

      {JOURNEY_STEPS.map((step) => (
        <div
          key={step.n}
          className={cn(
            "flex items-start gap-3 rounded-[11px] border px-3 py-[11px]",
            step.current
              ? "border-brand/30 bg-elevated [background:linear-gradient(90deg,var(--brand-soft),var(--bg-elevated)_70%)]"
              : "border-line bg-elevated",
          )}
        >
          <span
            className={cn(
              "tabular mt-px grid size-6 shrink-0 place-items-center rounded-[7px] border text-[11px] font-bold",
              step.current
                ? "border-brand bg-brand text-primary-foreground"
                : "border-line bg-surface text-ink-secondary",
            )}
          >
            {step.n}
          </span>
          <span className="flex flex-col">
            <span className="text-[13.5px] font-semibold text-ink-primary">{step.title}</span>
            <span className="mt-0.5 text-xs leading-snug text-ink-muted">{step.sub}</span>
          </span>
        </div>
      ))}
    </div>
  );
}
