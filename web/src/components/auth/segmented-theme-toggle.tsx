"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

import { cn } from "cn";

const emptySubscribe = () => () => {};

/** Segmented pill theme toggle (mocks: login.html / sigup.html) — sun and
 *  moon in a bordered capsule; the active side lifts with a surface fill and
 *  a 200ms transition. Scoped to the auth surface; the app shell keeps the
 *  single-button ThemeToggle. */
export function SegmentedThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // Hydration gate without an effect (lint-clean): false during SSR, true on
  // the client — prevents resolvedTheme-dependent markup mismatches.
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const isDark = mounted && resolvedTheme === "dark";

  const side = (active: boolean) =>
    cn(
      "grid h-[26px] w-[30px] place-items-center rounded-full transition-all duration-200",
      active
        ? "bg-surface text-ink-primary shadow-card"
        : "text-ink-muted hover:text-ink-primary",
    );

  return (
    <fieldset
      aria-label="Color theme"
      className="inline-flex rounded-full border border-line bg-elevated p-[3px]"
    >
      <button
        type="button"
        aria-label="Light mode"
        aria-pressed={!isDark}
        className={side(!isDark)}
        onClick={() => setTheme("light")}
      >
        <SunIcon aria-hidden="true" className="size-[14px]" />
      </button>
      <button
        type="button"
        aria-label="Dark mode"
        aria-pressed={isDark}
        className={side(isDark)}
        onClick={() => setTheme("dark")}
      >
        <MoonIcon aria-hidden="true" className="size-[14px]" />
      </button>
    </fieldset>
  );
}
