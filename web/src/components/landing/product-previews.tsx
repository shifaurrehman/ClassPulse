import type { ReactNode } from "react";
import { CircleCheckIcon, FileDownIcon, FileTextIcon, SchoolIcon } from "lucide-react";

import { cn } from "cn";

/** Landing "screenshots" (issue #42): the three product surfaces as
 *  hand-built DOM previews rather than images — they re-theme with the
 *  toggle, never drift from the tokens, and add zero JS (auth PreviewCard
 *  precedent). All data is illustrative, so each window is aria-hidden with
 *  a real <figcaption> carrying the meaning. Numbers use .tabular. */

const TREND = [84, 71, 88, 91, 93, 95, 96] as const;

const ROSTER = [
  { initials: "HR", name: "Hassan Raza", roll: "12", status: "Present", pill: "bg-status-present-bg text-status-present-text" },
  { initials: "AK", name: "Ayesha Khan", roll: "15", status: "Late", pill: "bg-status-pending-bg text-status-pending-text" },
  { initials: "BA", name: "Bilal Ahmed", roll: "07", status: "Absent", pill: "bg-status-absent-bg text-status-absent-text" },
  { initials: "ZA", name: "Zainab Ali", roll: "21", status: "Present", pill: "bg-status-present-bg text-status-present-text" },
] as const;

const CLASSES = [
  { name: "Grade 5 - A", pct: 96.8, bar: "bg-brand", value: "text-ink-primary" },
  { name: "Grade 6 - B", pct: 94.2, bar: "bg-brand", value: "text-ink-primary" },
  { name: "Grade 4 - A", pct: 91.5, bar: "bg-brand", value: "text-ink-primary" },
  { name: "Grade 3 - B", pct: 87.4, bar: "bg-pulse", value: "text-status-pending-text" },
] as const;

export function ProductPreviews() {
  return (
    <section
      id="product"
      aria-labelledby="product-heading"
      className="border-y border-line bg-subtle/60"
    >
      <div className="mx-auto max-w-6xl px-6 py-16 sm:px-8 lg:py-[72px]">
        <div className="max-w-2xl">
          <h2
            id="product-heading"
            className="font-display text-[26px] font-bold tracking-tight text-ink-primary sm:text-[30px]"
          >
            One calm interface, light or dark
          </h2>
          <p className="mt-2.5 text-[15px] leading-relaxed text-ink-secondary">
            Every screen is designed in both themes — switch anytime and the
            preference sticks on the device.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <DashboardPreview />
          <RollCallPreview />
          <ReportsPreview />
        </div>
      </div>
    </section>
  );
}

/** Shared window chrome for a preview card: surface icon, title, sub, right slot. */
function WindowHeader({
  title,
  sub,
  right,
}: {
  title: string;
  sub: string;
  right: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-line bg-subtle text-brand-text">
          <SchoolIcon aria-hidden="true" className="size-3.5" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[12.5px] font-semibold text-ink-primary">{title}</span>
          <span className="text-[11px] text-ink-muted">{sub}</span>
        </span>
      </div>
      {right}
    </div>
  );
}

function Caption({ title, sub }: { title: string; sub: string }) {
  return (
    <figcaption className="px-1">
      <div className="text-[13.5px] font-semibold text-ink-primary">{title}</div>
      <div className="mt-0.5 text-[12.5px] leading-snug text-ink-muted">{sub}</div>
    </figcaption>
  );
}

function DashboardPreview() {
  return (
    <figure className="flex flex-col gap-3.5">
      <div
        aria-hidden="true"
        className="flex flex-1 flex-col rounded-2xl border border-line bg-surface shadow-card"
      >
        <WindowHeader
          title="Demo Valley School"
          sub="Principal dashboard"
          right={
            <span className="tabular inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[10.5px] font-semibold text-brand-text">
              <span className="size-1.5 rounded-full bg-brand" />
              Today
            </span>
          }
        />
        <div className="flex flex-1 flex-col gap-3 p-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[10px] border border-line bg-subtle px-2.5 py-2">
              <div className="text-[10.5px] text-ink-muted">Attendance</div>
              <div className="tabular mt-px text-[15px] font-bold text-brand-text">96.4%</div>
            </div>
            <div className="rounded-[10px] border border-line bg-subtle px-2.5 py-2">
              <div className="text-[10.5px] text-ink-muted">Classes marked</div>
              <div className="tabular mt-px text-[15px] font-bold text-ink-primary">11 / 12</div>
            </div>
            <div className="rounded-[10px] border border-line bg-subtle px-2.5 py-2">
              <div className="text-[10.5px] text-ink-muted">Below 90%</div>
              <div className="tabular mt-px text-[15px] font-bold text-status-pending-text">3</div>
            </div>
          </div>

          {/* 7-day attendance trend (CSS bars; amber marks the dip) */}
          <div>
            <div className="text-[10.5px] text-ink-muted">Attendance · last 7 days</div>
            <div className="mt-2 flex h-14 items-end gap-1.5">
              {TREND.map((height, i) => (
                <div
                  key={i}
                  className={cn("flex-1 rounded-t-[3px]", i === 1 ? "bg-pulse/80" : "bg-brand/85")}
                  style={{ height: `${height}%` }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-subtle px-2.5 py-1.5 text-[11.5px]">
            <span className="font-medium text-ink-primary">Grade 6 - B · Ali Hamza</span>
            <span className="tabular flex items-center gap-1.5 font-semibold text-brand-text">
              <CircleCheckIcon aria-hidden="true" className="size-3.5" />
              08:57
            </span>
          </div>
        </div>
      </div>
      <Caption
        title="Principal dashboard"
        sub="Attendance, classes marked, and at-risk counts — refreshed as teachers submit."
      />
    </figure>
  );
}

function RollCallPreview() {
  return (
    <figure className="flex flex-col gap-3.5">
      <div
        aria-hidden="true"
        className="flex flex-1 flex-col rounded-2xl border border-line bg-surface shadow-card"
      >
        <WindowHeader
          title="Grade 6 - B"
          sub="Roll call · 32 students"
          right={
            <span className="inline-flex shrink-0 items-center rounded-full bg-status-pending-bg px-2.5 py-1 text-[10.5px] font-semibold text-status-pending-text">
              Marking…
            </span>
          }
        />
        <div className="flex flex-1 flex-col gap-2 p-4">
          {ROSTER.map((student) => (
            <div key={student.roll} className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-[12px] font-medium text-ink-primary">
                <span className="grid size-[22px] shrink-0 place-items-center rounded-md border border-line bg-subtle text-[9.5px] font-semibold text-ink-secondary">
                  {student.initials}
                </span>
                <span className="truncate">{student.name}</span>
                <span className="tabular shrink-0 text-[10.5px] text-ink-muted">· {student.roll}</span>
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2 py-[3px] text-[10.5px] font-semibold",
                  student.pill,
                )}
              >
                {student.status}
              </span>
            </div>
          ))}

          <div className="mt-1 grid h-9 place-items-center rounded-lg bg-brand text-[12.5px] font-semibold text-primary-foreground">
            Submit attendance
          </div>
        </div>
      </div>
      <Caption
        title="Teacher roll call"
        sub="Roster defaults to Present; one tap changes a status. Seconds, not minutes."
      />
    </figure>
  );
}

function ReportsPreview() {
  return (
    <figure className="flex flex-col gap-3.5">
      <div
        aria-hidden="true"
        className="flex flex-1 flex-col rounded-2xl border border-line bg-surface shadow-card"
      >
        <WindowHeader
          title="Class Comparison"
          sub="Demo Valley School · this month"
          right={
            <span className="tabular inline-flex shrink-0 items-center rounded-full bg-brand-soft px-2.5 py-1 text-[10.5px] font-semibold text-brand-text">
              12 classes
            </span>
          }
        />
        <div className="flex flex-1 flex-col gap-3 p-4">
          {CLASSES.map((klass) => (
            <div key={klass.name} className="flex items-center gap-2.5">
              <span className="w-[80px] shrink-0 text-[11.5px] font-medium text-ink-primary">
                {klass.name}
              </span>
              <div className="h-1.5 flex-1 rounded-full bg-subtle">
                <div
                  className={cn("h-full rounded-full", klass.bar)}
                  style={{ width: `${klass.pct}%` }}
                />
              </div>
              <span className={cn("tabular w-[42px] shrink-0 text-right text-[11.5px] font-semibold", klass.value)}>
                {klass.pct.toFixed(1)}%
              </span>
            </div>
          ))}

          <div className="mt-auto flex items-center justify-between gap-2 pt-1">
            <span className="text-[10.5px] text-ink-muted">
              Below <span className="tabular">90%</span> is flagged at risk
            </span>
            <span className="flex gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-lg border border-line bg-subtle px-2.5 py-1 text-[10.5px] font-semibold text-ink-secondary">
                <FileDownIcon aria-hidden="true" className="size-3" />
                CSV
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-line bg-subtle px-2.5 py-1 text-[10.5px] font-semibold text-ink-secondary">
                <FileTextIcon aria-hidden="true" className="size-3" />
                PDF
              </span>
            </span>
          </div>
        </div>
      </div>
      <Caption
        title="Reports & exports"
        sub="Class comparisons with at-risk flags, exportable as CSV or PDF."
      />
    </figure>
  );
}
