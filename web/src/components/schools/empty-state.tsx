"use client";

import { PlusIcon, SchoolIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

const STEPS = [
  {
    n: "01",
    title: "Set up your school",
    desc: "Configure your school name and local timezone so attendance dates stay accurate.",
  },
  {
    n: "02",
    title: "Add classes & teachers",
    desc: "Organize grades, enroll students, and invite faculty members by email.",
  },
  {
    n: "03",
    title: "Track & export reports",
    desc: "Mark daily roll calls in seconds and spot at-risk attendance automatically.",
  },
] as const;

/** Empty state for /schools (mock: gemini-code empty-card + steps-grid):
 *  hero card with the user's real email in the invite copy, plus the 3-step
 *  quick-start strip. The secondary CTA previews sample schools. */
export function SchoolsEmptyState({
  email,
  onCreate,
  onPreview,
}: {
  email: string;
  onCreate: () => void;
  onPreview: () => void;
}) {
  return (
    <div>
      <section className="relative overflow-hidden rounded-2xl border border-line bg-surface px-8 py-12 text-center shadow-card">
        {/* Radial emerald glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 0%, rgba(5, 150, 105, 0.09), transparent 55%)",
          }}
        />
        <span className="relative mx-auto mb-4.5 grid size-14 place-items-center rounded-[14px] border border-brand/30 bg-brand-soft text-brand-text">
          <SchoolIcon aria-hidden="true" className="size-[26px]" />
        </span>
        <h2 className="relative mb-2 text-lg font-semibold tracking-tight text-ink-primary">
          You don&rsquo;t belong to any school yet
        </h2>
        <p className="relative mx-auto mb-6 max-w-[460px] text-sm leading-relaxed text-ink-secondary">
          Create a new school workspace to get started as a Principal, or ask your
          school&rsquo;s administrator to invite{" "}
          <strong className="font-semibold text-ink-primary">{email}</strong>.
        </p>
        <div className="relative flex flex-wrap items-center justify-center gap-3">
          <Button
            className="gap-2 transition-transform hover:-translate-y-0.5 active:translate-y-0"
            onClick={onCreate}
          >
            <PlusIcon aria-hidden="true" className="size-[15px]" />
            Create your first school
          </Button>
          <Button variant="outline" onClick={onPreview}>
            Preview with sample school
          </Button>
        </div>
      </section>

      <div className="mt-5 grid gap-3.5 md:grid-cols-3">
        {STEPS.map((step) => (
          <div
            key={step.n}
            className="flex items-start gap-3.5 rounded-xl border border-line bg-surface p-4 px-5 shadow-card"
          >
            <span className="tabular grid size-[26px] shrink-0 place-items-center rounded-[7px] border border-line bg-subtle text-xs font-bold text-brand-text">
              {step.n}
            </span>
            <span className="flex flex-col">
              <span className="mb-0.5 text-[13.5px] font-semibold text-ink-primary">
                {step.title}
              </span>
              <span className="text-[12.5px] leading-snug text-ink-secondary">{step.desc}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
