"use client";

import { CheckIcon, PaletteIcon } from "lucide-react";
import { useTheme } from "next-themes";

import { cn } from "cn";

import { Card } from "@/components/ui/card";

/** Mockup .theme-preview: a flat 36px window with two content bars — the
 *  first a neutral chrome bar, the second a brand accent bar. Depicts that
 *  theme's own palette (fixed swatches), not the live tokens. */
const PREVIEW_BACKGROUND: Record<"light" | "dark" | "system", string> = {
  light: "#FAF9F6",
  dark: "#0C0A09",
  system: "linear-gradient(135deg, #FAF9F6 50%, #0C0A09 50%)",
};

function ThemePreview({ mode }: { mode: "light" | "dark" | "system" }) {
  const background = PREVIEW_BACKGROUND[mode];

  return (
    <span
      aria-hidden="true"
      className="flex h-9 flex-col justify-between gap-1 rounded-md border border-ink-muted/20 p-1.5"
      style={{ background }}
    >
      {mode !== "system" && (
        <>
          <span
            className="h-1 rounded-full"
            style={{
              backgroundColor: mode === "light" ? "#D6D3D1" : "#292524",
              width: "70%",
            }}
          />
          <span
            className="h-1 rounded-full"
            style={{
              backgroundColor: mode === "light" ? "#059669" : "#10B981",
              width: "45%",
            }}
          />
        </>
      )}
    </span>
  );
}

/** Mockup .check-circle: 14px circle, filled emerald with a check when active. */
function CheckCircle({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-3.5 shrink-0 place-items-center rounded-full border-[1.5px]",
        active ? "border-brand bg-brand" : "border-ink-muted/40",
      )}
    >
      {active && <CheckIcon className="size-2.5 text-primary-foreground" strokeWidth={3} />}
    </span>
  );
}

/** Settings → Appearance (F19): visual theme selector, persisted by next-themes. */
export function AppearanceSection() {
  const { theme, setTheme } = useTheme();

  const options = [
    { key: "light", label: "Light" },
    { key: "dark", label: "Dark" },
    { key: "system", label: "System" },
  ] as const;

  return (
    <Card className="[--card-spacing:0px]">
      {/* Header strip (mockup .card-header) */}
      <div className="flex items-center gap-3 border-b border-line px-5.5 pt-4.5 pb-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-subtle text-brand-text">
          <PaletteIcon aria-hidden="true" className="size-4.5" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ink-primary">Appearance</h2>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            How ClassPulse looks on this device
          </p>
        </div>
      </div>

      {/* Visual selector (mockup .theme-cards) */}
      <div className="px-5.5 py-5">
        <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Theme">
          {options.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={theme === key}
              onClick={() => setTheme(key)}
              className={cn(
                "flex flex-col gap-2 rounded-[10px] border bg-subtle px-2.5 py-3 text-left transition-colors hover:border-ink-muted/40",
                theme === key && "border-brand bg-brand-soft hover:border-brand",
              )}
            >
              <ThemePreview mode={key} />
              <span className="flex items-center justify-between gap-1 text-[12.5px] font-semibold text-ink-primary">
                {label}
                <CheckCircle active={theme === key} />
              </span>
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}
