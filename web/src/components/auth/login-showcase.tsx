import { SchoolIcon } from "lucide-react";

/** Left panel of the redesigned /login — static marketing showcase over the
 *  Ivy Emerald & Warm Stone tokens (mock: login.html, mapped per the design
 *  system). The "Live Sync" dot is intentionally STATIC: the design system
 *  reserves animate-ping for genuinely real-time data, and this preview is
 *  an illustration. Numbers use .tabular per the system. */
export function LoginShowcase() {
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

      {/* Headline + product preview — my-auto (vertical only, like the mock's
       *  `margin: auto 0`) keeps the column LEFT-ALIGNED at the panel padding. */}
      <div className="relative z-[1] my-auto w-full max-w-[500px]">
        <span className="mb-4.5 inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3 py-[5px] text-xs font-semibold text-brand-text">
          <span className="size-1.5 rounded-full bg-brand" />
          School Attendance &amp; Analytics
        </span>
        <h1 className="font-display mb-3.5 text-[34px] font-bold leading-[1.18] tracking-tight text-ink-primary">
          Real-time attendance clarity for every classroom.
        </h1>
        <p className="mb-8 max-w-[46ch] text-[15px] leading-relaxed text-ink-secondary">
          Track daily student and staff attendance, identify at-risk trends early, and export
          audit-ready reports across your entire school.
        </p>

        {/* Product preview card — floating marketing shadow from the mock
         *  (sanctioned exception to flat elevation; app surfaces keep shadow-card). */}
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-[0_20px_45px_rgba(28,25,23,0.08)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
          <div className="mb-4 flex items-center justify-between border-b border-line pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-lg border border-line bg-subtle text-brand-text">
                <SchoolIcon className="size-4" />
              </span>
              <span className="flex flex-col">
                <span className="text-[13.5px] font-semibold text-ink-primary">
                  Demo Valley School
                </span>
                <span className="text-[11.5px] text-ink-muted">
                  Morning Roll Call · Active
                </span>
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
              <div className="tabular mt-[3px] text-lg font-bold text-status-pending-text">
                3
              </div>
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
      </div>

      {/* Footer chips */}
      <div className="relative z-[1] flex items-center justify-between text-xs text-ink-muted">
        <span>Multi-tenant Row-Level Security</span>
        <span>Timezone-aware attendance logs</span>
      </div>
    </section>
  );
}
