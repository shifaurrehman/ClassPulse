import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * Token contrast regression test (TD-06's prescribed audit, made durable).
 *
 * Parses the ACTUAL token declarations in globals.css — no duplicated hexes —
 * and asserts every text token clears WCAG AA (4.5:1) on the worst-case
 * surface it can appear on, in both themes, including the alpha-composited
 * status pill backgrounds. Documented exceptions (accent tokens used as
 * large-only glyphs) are pinned at the large-text threshold (3:1) so a
 * regression in either direction fails.
 */

type Rgba = { r: number; g: number; b: number; a?: number };

function parseColor(raw: string): Rgba {
  const hex = raw.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = hex[1];
    return { r: parseInt(n.slice(0, 2), 16), g: parseInt(n.slice(2, 4), 16), b: parseInt(n.slice(4, 6), 16) };
  }
  const rgba = raw.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)$/i);
  if (rgba) {
    return { r: +rgba[1], g: +rgba[2], b: +rgba[3], a: rgba[4] === undefined ? 1 : +rgba[4] };
  }
  throw new Error(`unparseable color: ${raw}`);
}

function luminance({ r, g, b }: Rgba): number {
  const ch = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

function contrast(fg: string, bg: string): number {
  const l = [luminance(parseColor(fg)), luminance(parseColor(bg))].sort((a, b) => b - a);
  return (l[0] + 0.05) / (l[1] + 0.05);
}

/** Composite an rgba() token over an opaque base (what the browser paints). */
function over(alphaColor: string, base: string): string {
  const fg = parseColor(alphaColor);
  const bg = parseColor(base);
  const mix = (k: "r" | "g" | "b") => Math.round(fg[k] * (fg.a ?? 1) + bg[k] * (1 - (fg.a ?? 1)));
  return `#${[mix("r"), mix("g"), mix("b")].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function tokensFromBlock(block: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const m of block.matchAll(/(--[a-z-]+)\s*:\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
  return vars;
}

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
function themeBlock(selector: string): Record<string, string> {
  // Match the literal `selector { … }` block — a bare indexOf would hit
  // Tailwind's `@custom-variant dark (&:is(.dark *))` directive first.
  const m = css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`));
  expect(m, `${selector} block missing from globals.css`).not.toBeNull();
  return tokensFromBlock(m![1]);
}

const LIGHT = themeBlock(":root");
const DARK = themeBlock(".dark");

const AA = 4.5;
const LARGE = 3.0;

describe("token contrast — light theme", () => {
  const surfaces = ["--bg-canvas", "--bg-surface", "--bg-subtle"].map((v) => LIGHT[v]);

  it.each([
    ["text-primary", LIGHT["--text-primary"]],
    ["text-secondary", LIGHT["--text-secondary"]],
    ["text-muted", LIGHT["--text-muted"]],
    ["brand-text", LIGHT["--brand-text"]],
    ["brand-pulse-text", LIGHT["--brand-pulse-text"]],
  ])("%s clears AA on every light surface", (_name, token) => {
    for (const surface of surfaces) expect(contrast(token, surface)).toBeGreaterThanOrEqual(AA);
  });

  it("brand-pulse-text clears AA on the pulse-soft banner fill", () => {
    for (const surface of surfaces) {
      expect(contrast(LIGHT["--brand-pulse-text"], over(LIGHT["--pulse-soft"], surface))).toBeGreaterThanOrEqual(AA);
    }
  });

  it.each([
    ["present", "--status-present-text", "--status-present-bg"],
    ["pending", "--status-pending-text", "--status-pending-bg"],
    ["absent", "--status-absent-text", "--status-absent-bg"],
  ])("%s pill text clears AA on its pill background", (_name, text, bg) => {
    expect(contrast(LIGHT[text], LIGHT[bg])).toBeGreaterThanOrEqual(AA);
  });

  it("brand-primary-as-text stays at its documented large-only ratio (regression pin)", () => {
    // Documented exception (SKILL.md): #059669 is 3.58:1 as text — allowed
    // only for large glyphs, never small text. Pin the band so drift fails.
    for (const surface of surfaces) {
      const r = contrast(LIGHT["--brand-primary"], surface);
      expect(r).toBeGreaterThanOrEqual(LARGE);
      expect(r).toBeLessThan(AA);
    }
  });
});

describe("token contrast — dark theme", () => {
  const surfaces = ["--bg-canvas", "--bg-surface", "--bg-subtle", "--bg-elevated"].map((v) => DARK[v]);

  it.each([
    ["text-primary", DARK["--text-primary"]],
    ["text-secondary", DARK["--text-secondary"]],
    ["text-muted", DARK["--text-muted"]],
    ["brand-text", DARK["--brand-text"]],
    ["brand-pulse-text", DARK["--brand-pulse-text"]],
  ])("%s clears AA on every dark surface", (_name, token) => {
    for (const surface of surfaces) expect(contrast(token, surface)).toBeGreaterThanOrEqual(AA);
  });

  it.each([
    ["present", "--status-present-text", "--status-present-bg"],
    ["pending", "--status-pending-text", "--status-pending-bg"],
    ["absent", "--status-absent-text", "--status-absent-bg"],
  ])("%s pill text clears AA on its pill background composited over every surface", (_name, text, bg) => {
    for (const surface of surfaces) {
      expect(contrast(DARK[text], over(DARK[bg], surface))).toBeGreaterThanOrEqual(AA);
    }
  });
});
