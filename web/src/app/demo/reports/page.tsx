import type { Metadata } from "next";

import { demoAtRiskStudents, demoClassRows } from "@/lib/demo-snapshot";

// Public demo reports page (issue #51): the class comparison and at-risk
// list, computed by the SAME shared aggregation the product's reports use
// (classRows in @classpulse/shared) — the demo can't drift from the math.

export const metadata: Metadata = {
  title: "Reports — ClassPulse demo",
  description: "Class comparison and at-risk students in the ClassPulse demo school — read-only.",
};

export default function DemoReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Reports</h1>
        <p className="text-sm text-ink-secondary">
          Class comparison across the sample period, and the students below the
          90% line.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
        <table className="w-full text-sm">
          <thead className="bg-subtle/60 text-left text-[11px] tracking-wider text-ink-muted uppercase">
            <tr className="border-b border-line">
              <th scope="col" className="px-4 py-3 font-medium">Class</th>
              <th scope="col" className="px-4 py-3 font-medium">Roster</th>
              <th scope="col" className="px-4 py-3 font-medium">Sessions</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Attendance</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Below 90%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {demoClassRows.map((row) => (
              <tr key={row.classId}>
                <td className="px-4 py-3.5 font-medium text-ink-primary">{row.className}</td>
                <td className="tabular px-4 py-3.5 text-ink-secondary">{row.rosterSize}</td>
                <td className="tabular px-4 py-3.5 text-ink-secondary">{row.sessionsHeld}</td>
                <td className="tabular px-4 py-3.5 text-right font-semibold text-ink-primary">
                  {row.rate === null ? "—" : `${(row.rate * 100).toFixed(1)}%`}
                </td>
                <td className="tabular px-4 py-3.5 text-right">
                  {row.flaggedStudents > 0 ? (
                    <span className="rounded-full bg-status-pending-bg px-2 py-[3px] text-[11px] font-semibold text-status-pending-text">
                      {row.flaggedStudents}
                    </span>
                  ) : (
                    <span className="text-ink-muted">0</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section
        aria-labelledby="demo-at-risk"
        className="rounded-xl border border-line bg-surface p-5 shadow-card"
      >
        <h2 id="demo-at-risk" className="text-[15px] font-semibold text-ink-primary">
          At-risk students
        </h2>
        <p className="mt-0.5 text-[12.5px] text-ink-muted">
          Attendance below 90% across the sample period.
        </p>
        {demoAtRiskStudents.length === 0 ? (
          <p className="mt-4 text-sm text-ink-secondary">
            No student is below the line in the sample period.
          </p>
        ) : (
          <div className="mt-4 flex flex-col gap-2">
            {demoAtRiskStudents.map((student) => (
              <div
                key={student.id}
                className="flex items-center justify-between rounded-lg bg-subtle px-3 py-2 text-[13px]"
              >
                <span className="font-medium text-ink-primary">
                  {student.name}
                  <span className="font-normal text-ink-secondary"> · {student.className}</span>
                </span>
                <span className="tabular text-[12px] font-semibold text-status-pending-text">
                  {((student.rate ?? 0) * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
