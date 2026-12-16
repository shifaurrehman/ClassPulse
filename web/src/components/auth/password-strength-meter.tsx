"use client";

import { CheckIcon } from "lucide-react";

import { cn } from "cn";

/** Live password-strength meter for the signup form (mock: sigup.html).
 *  Score heuristic, verbatim from the mock: +1 non-empty, +1 length ≥ 8,
 *  +1 has an uppercase letter AND a digit, +1 has a symbol AND length ≥ 10.
 *  Pure — driven entirely by `value`; bars/labels use status tokens. */
export function scorePassword(value: string): number {
  let score = 0;
  if (value.length > 0) score += 1;
  if (value.length >= 8) score += 1;
  if (/[A-Z]/.test(value) && /[0-9]/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value) && value.length >= 10) score += 1;
  return score;
}

const LABELS = ["", "Weak", "Fair", "Good", "Strong"] as const;

export function PasswordStrengthMeter({ value }: { value: string }) {
  const score = scorePassword(value);
  const hasMin = value.length >= 8;
  const barColor =
    score <= 1 ? "bg-status-absent-text" : score === 2 ? "bg-status-pending-text" : "bg-status-present-text";

  return (
    <div className="mt-0.5 flex flex-col gap-1.5">
      <div className="grid grid-cols-4 gap-[5px]">
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            aria-hidden="true"
            className={cn(
              "h-1 rounded-full transition-colors duration-200",
              index < score ? barColor : "bg-subtle",
            )}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span
          className={cn(
            "inline-flex items-center gap-[5px] transition-colors duration-200",
            hasMin && "font-medium text-status-present-text",
          )}
        >
          <CheckIcon aria-hidden="true" className="size-[13px]" />
          At least 8 characters
        </span>
        <span aria-live="polite" className={cn(score >= 3 && "text-status-present-text")}>
          {LABELS[score]}
        </span>
      </div>
    </div>
  );
}
