/** Landing core-loop walkthrough (issue #42, audit §4.5): create school →
 *  invite teacher → attendance → review. Step styling follows the auth
 *  JourneyCard pattern (numbered chip over a surface card); step numbers
 *  use .tabular per the design system. */

const STEPS = [
  {
    n: 1,
    title: "Create your school",
    sub: "Name it and pick your timezone — the academic year starts itself.",
  },
  {
    n: 2,
    title: "Invite your teachers",
    sub: "Each teacher gets an email invite and signs in on any phone.",
  },
  {
    n: 3,
    title: "Teachers take attendance",
    sub: "Roll call takes seconds, and every submission locks with a timestamp.",
  },
  {
    n: 4,
    title: "Review at a glance",
    sub: "Dashboards fill in through the day; export CSV or PDF anytime.",
  },
] as const;

export function CoreLoop() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-heading"
      className="mx-auto max-w-6xl px-6 py-16 sm:px-8 lg:py-[72px]"
    >
      <div className="max-w-2xl">
        <h2
          id="how-heading"
          className="font-display text-[26px] font-bold tracking-tight text-ink-primary sm:text-[30px]"
        >
          How it works
        </h2>
        <p className="mt-2.5 text-[15px] leading-relaxed text-ink-secondary">
          The whole loop, start to finish — designed so nothing needs a
          training session.
        </p>
      </div>

      <ol className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((step) => (
          <li key={step.n} className="rounded-xl border border-line bg-surface p-5 shadow-card">
            <span className="tabular grid size-8 place-items-center rounded-[10px] border border-brand/30 bg-brand-soft text-[13px] font-bold text-brand-text">
              {step.n}
            </span>
            <h3 className="mt-4 text-[14.5px] font-semibold text-ink-primary">{step.title}</h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-secondary">{step.sub}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
