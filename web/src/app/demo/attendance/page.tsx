import type { Metadata } from "next";

import {
  demoActiveClasses,
  demoClassNameById,
  demoLatestDate,
  demoLatestSessionByClass,
  demoMemberNameByProfile,
  demoSnapshot,
} from "@/lib/demo-snapshot";

// Public demo attendance day view (issue #51): every class on the sample
// school's latest day — submitted tallies plus the honest Pending row.

export const metadata: Metadata = {
  title: "Attendance — ClassPulse demo",
  description: "The attendance day view in the ClassPulse demo school — read-only.",
};

function tallies(sessionId: string) {
  let present = 0;
  let late = 0;
  let absent = 0;
  for (const r of demoSnapshot.records) {
    if (r.session_id !== sessionId) continue;
    if (r.status === "present") present++;
    else if (r.status === "late") late++;
    else absent++;
  }
  return { present, late, absent };
}

export default function DemoAttendancePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Attendance</h1>
        <p className="tabular text-sm text-ink-secondary">Day view · {demoLatestDate}</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
        <table className="w-full text-sm">
          <thead className="bg-subtle/60 text-left text-[11px] tracking-wider text-ink-muted uppercase">
            <tr className="border-b border-line">
              <th scope="col" className="px-4 py-3 font-medium">Class</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
              <th scope="col" className="px-4 py-3 font-medium">Submitted</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Present / Late / Absent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {demoActiveClasses.map((klass) => {
              const session = demoLatestSessionByClass.get(klass.id);
              const submitter = session
                ? demoMemberNameByProfile.get(
                    demoSnapshot.sessions.find((s) => s.id === session.id)?.submitted_by ?? "",
                  )
                : null;
              const time = session
                ? new Date(session.submitted_at).toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                    timeZone: demoSnapshot.school.timezone,
                  })
                : null;
              const tally = session ? tallies(session.id) : null;
              return (
                <tr key={klass.id}>
                  <td className="px-4 py-3.5 font-medium text-ink-primary">
                    {demoClassNameById.get(klass.id) ?? klass.name}
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={
                        session
                          ? "rounded-full bg-status-present-bg px-2 py-[3px] text-[11px] font-semibold text-status-present-text"
                          : "rounded-full bg-status-pending-bg px-2 py-[3px] text-[11px] font-semibold text-status-pending-text"
                      }
                    >
                      {session ? "Submitted" : "Pending"}
                    </span>
                  </td>
                  <td className="tabular px-4 py-3.5 text-ink-secondary">
                    {session ? `${time} · ${submitter}` : "—"}
                  </td>
                  <td className="tabular px-4 py-3.5 text-right font-medium text-ink-primary">
                    {tally ? `${tally.present} / ${tally.late} / ${tally.absent}` : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-[12.5px] text-ink-muted">
        Classes submit as their teachers mark the roll — a class still Pending
        mid-morning is the normal picture, not an error. Everything on this
        page is sample data.
      </p>
    </div>
  );
}
