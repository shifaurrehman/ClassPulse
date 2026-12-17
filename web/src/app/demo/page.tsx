import type { Metadata } from "next";
import { CheckCheckIcon, GraduationCapIcon, SchoolIcon, UsersIcon } from "lucide-react";

import {
  demoActiveClasses,
  demoActiveStudents,
  demoLatestDate,
  demoLatestRate,
  demoLatestSessionByClass,
  demoLatestTally,
  demoRecentSubmissions,
  demoSnapshot,
  demoTeachersPresent,
  demoTrend,
  demoUnsubmittedClasses,
} from "@/lib/demo-snapshot";

// Public demo dashboard (issue #51): the principal's view of the sample
// school, rendered from the committed snapshot. Static markup on purpose —
// the read-only demo carries no client JS beyond the shared chrome (icons
// render inline SVG server-side; KpiTile's count-up is a live-app behavior).

const TITLE = "ClassPulse demo — Demo Valley School";
const DESCRIPTION =
  "Walk a full school in the ClassPulse demo: live-style dashboard, attendance day view, roster, and reports — read-only, no signup needed.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website" },
};

function Tile({
  label,
  icon: Icon,
  value,
  sublabel,
}: {
  label: string;
  icon: typeof UsersIcon;
  value: string;
  sublabel: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-line bg-surface p-4 shadow-card">
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
          <Icon aria-hidden="true" className="size-4" />
        </span>
        <span className="text-sm text-ink-secondary">{label}</span>
      </div>
      <span className="tabular pl-0.5 text-2xl font-bold tracking-tight text-ink-primary">
        {value}
      </span>
      <span className="pl-0.5 text-xs text-ink-muted">{sublabel}</span>
    </div>
  );
}

export default function DemoDashboardPage() {
  const submittedClasses = demoLatestSessionByClass.size;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
          {demoSnapshot.school.name}
        </h1>
        <p className="tabular text-sm text-ink-secondary">
          Principal dashboard · {demoLatestDate} · Academic year {demoSnapshot.year_label}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile
          label="Attendance"
          icon={UsersIcon}
          value={demoLatestRate === null ? "—" : `${(demoLatestRate * 100).toFixed(1)}%`}
          sublabel="today's roll call"
        />
        <Tile
          label="Students present"
          icon={CheckCheckIcon}
          value={String(demoLatestTally.present)}
          sublabel={`of ${demoActiveStudents.length} students`}
        />
        <Tile
          label="Teachers present"
          icon={GraduationCapIcon}
          value={demoTeachersPresent === null ? "—" : String(demoTeachersPresent)}
          sublabel={`of ${demoSnapshot.members.filter((m) => m.role === "teacher").length} teachers`}
        />
        <Tile
          label="Classes marked"
          icon={SchoolIcon}
          value={String(submittedClasses)}
          sublabel={`of ${demoActiveClasses.length} classes`}
        />
      </div>

      {/* 7-day attendance trend (CSS bars — the seed leaves visible dips). */}
      <section
        aria-label="Attendance trend"
        className="rounded-xl border border-line bg-surface p-5 shadow-card"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-ink-primary">Attendance · last 7 days</h2>
          <span className="text-xs text-ink-muted">sample period</span>
        </div>
        <div className="mt-4 flex h-16 items-end gap-1.5">
          {demoTrend.map((rate, i) => (
            <div
              key={i}
              className={`flex-1 rounded-t-[3px] ${rate !== null && rate < 0.9 ? "bg-pulse/80" : "bg-brand/85"}`}
              style={{ height: `${rate === null ? 8 : Math.max(rate * 100, 8)}%` }}
            />
          ))}
        </div>
      </section>

      <section
        aria-labelledby="demo-activity"
        className="rounded-xl border border-line bg-surface p-5 shadow-card"
      >
        <h2 id="demo-activity" className="text-[15px] font-semibold text-ink-primary">
          Recent activity
        </h2>
        <p className="mt-0.5 text-[12.5px] text-ink-muted">
          Submissions arrive as teachers mark the roll — this is exactly what
          your morning looks like.
        </p>
        <div className="mt-4 flex flex-col gap-2">
          {demoRecentSubmissions.map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between rounded-lg bg-subtle px-3 py-2 text-[13px]"
            >
              <span className="font-medium text-ink-primary">
                {row.className} · {row.teacher}
              </span>
              <span className="tabular text-[12px] font-semibold text-status-present-text">
                {row.time}
              </span>
            </div>
          ))}
          {demoUnsubmittedClasses.map((klass) => (
            <div
              key={klass.id}
              className="flex items-center justify-between rounded-lg bg-subtle px-3 py-2 text-[13px]"
            >
              <span className="font-medium text-ink-primary">{klass.name}</span>
              <span className="text-[12px] font-semibold text-status-pending-text">Pending</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
