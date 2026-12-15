"use client";

/**
 * Half-circle arc meter (dashboard "Recent Activity" hero gauge).
 * Pure SVG — track + gradient progress arc via stroke-dashoffset, token colors.
 * value is a percentage (0-100); null renders "—" with an empty arc.
 */
const RADIUS = 88;
const ARC_LENGTH = Math.PI * RADIUS; // semicircle ≈ 276.5

export function ArcMeter({
  value,
  label,
}: {
  value: number | null;
  label: string;
}) {
  const clamped = value === null ? 0 : Math.min(100, Math.max(0, value));
  const offset = ARC_LENGTH * (1 - clamped / 100);

  return (
    <div className="relative flex flex-col items-center justify-center" role="img" aria-label={label}>
      <svg viewBox="0 0 220 124" className="h-[116px] w-52 overflow-visible">
        <defs>
          <linearGradient id="arcBrandGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--brand-primary)" />
            <stop offset="100%" stopColor="var(--brand-primary-hover)" />
          </linearGradient>
        </defs>
        {/* Track */}
        <path
          d="M 22 106 A 88 88 0 0 1 198 106"
          fill="none"
          stroke="var(--border-default)"
          strokeWidth={12}
          strokeLinecap="round"
        />
        {/* Progress */}
        <path
          d="M 22 106 A 88 88 0 0 1 198 106"
          fill="none"
          stroke="url(#arcBrandGrad)"
          strokeWidth={12}
          strokeLinecap="round"
          strokeDasharray={ARC_LENGTH}
          strokeDashoffset={offset}
          className="[transition:stroke-dashoffset_450ms_cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        />
        {/* Ticks at 0% / 50% / 100% */}
        <line x1={22} y1={106} x2={30} y2={106} stroke="var(--text-muted)" strokeOpacity={0.5} strokeWidth={1.5} />
        <line x1={110} y1={18} x2={110} y2={26} stroke="var(--text-muted)" strokeOpacity={0.5} strokeWidth={1.5} />
        <line x1={198} y1={106} x2={190} y2={106} stroke="var(--text-muted)" strokeOpacity={0.5} strokeWidth={1.5} />
      </svg>
      {/* Center readout */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 pb-1 text-center">
        <div className="text-2xl font-semibold tabular tracking-tight text-ink-primary">
          {value === null ? "—" : `${Math.round(value)}%`}
        </div>
        <div className="mt-0.5 text-[11px] font-medium text-brand-text">{label}</div>
      </div>
    </div>
  );
}
