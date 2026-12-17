import type { Metadata } from "next";

import { demoRoster, demoSnapshot } from "@/lib/demo-snapshot";

// Public demo students page (issue #51): the sample school's roster.

export const metadata: Metadata = {
  title: "Students — ClassPulse demo",
  description: "The student roster in the ClassPulse demo school — read-only.",
};

export default function DemoStudentsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Students</h1>
        <p className="tabular text-sm text-ink-secondary">
          {demoRoster.length} active · Academic year {demoSnapshot.year_label}
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
        <table className="w-full text-sm">
          <thead className="bg-subtle/60 text-left text-[11px] tracking-wider text-ink-muted uppercase">
            <tr className="border-b border-line">
              <th scope="col" className="px-4 py-3 font-medium">Name</th>
              <th scope="col" className="px-4 py-3 font-medium">Class</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {demoRoster.map((student) => (
              <tr key={student.id}>
                <td className="px-4 py-3 font-medium text-ink-primary">{student.name}</td>
                <td className="px-4 py-3 text-ink-secondary">{student.className}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[12.5px] text-ink-muted">
        Students never have logins — principals and teachers are the only
        accounts. Everything on this page is sample data.
      </p>
    </div>
  );
}
