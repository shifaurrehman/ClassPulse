"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";

import { cn } from "cn";

const emptySubscribe = () => () => {};

/** Segmented glass theme toggle (mocks: login.html / sigup.html, upgraded to
 *  a sliding glass thumb per user review): one frosted thumb glides across
 *  the capsule with a springy 320ms ease when the theme flips, the icons
 *  crossfade; the page itself fades via the body transition in globals.css.
 *  Scoped to the auth surface; the app shell keeps ThemeToggle. */
export function SegmentedThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  // Hydration gate without an effect (lint-clean): false during SSR, true on
  // the client — prevents resolvedTheme-dependent markup mismatches.
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <div
      className="relative inline-flex rounded-full border border-line bg-subtle/70 p-[3px] backdrop-blur-md dark:bg-elevated/60"
      aria-label="Color theme"
    >
      {/* Glass thumb — slides under the active side (30px per slot). Light
       *  mode: white glass over the warm-gray capsule (mock's #f3f1ec). */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-[3px] left-[3px] h-[26px] w-[30px] rounded-full",
          "border border-white/60 bg-gradient-to-b from-white/90 to-white/70 shadow-card backdrop-blur-sm",
          "dark:border-white/10 dark:from-white/15 dark:to-white/5",
          "transition-transform duration-300 [transition-timing-function:cubic-bezier(0.34,1.4,0.64,1)]",
          isDark && "translate-x-[30px]",
        )}
      />
      <button
        type="button"
        aria-label="Light mode"
        aria-pressed={!isDark}
        className={cn(
          "relative z-[1] grid h-[26px] w-[30px] place-items-center rounded-full transition-colors duration-300",
          !isDark ? "text-ink-primary" : "text-ink-muted hover:text-ink-primary",
        )}
        onClick={() => setTheme("light")}
      >
        <SunIcon aria-hidden="true" className="size-[14px]" />
      </button>
      <button
        type="button"
        aria-label="Dark mode"
        aria-pressed={isDark}
        className={cn(
          "relative z-[1] grid h-[26px] w-[30px] place-items-center rounded-full transition-colors duration-300",
          isDark ? "text-ink-primary" : "text-ink-muted hover:text-ink-primary",
        )}
        onClick={() => setTheme("dark")}
      >
        <MoonIcon aria-hidden="true" className="size-[14px]" />
      </button>
    </div>
  );
}
