// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SUPPORT_EMAIL } from "@classpulse/shared";

import { SupportSection } from "./support-section";

const ENV_KEY = "NEXT_PUBLIC_SUPPORT_WHATSAPP";

afterEach(() => {
  delete process.env[ENV_KEY];
});

describe("SupportSection (#49)", () => {
  it("while the operator number is unset: email only, no response target", () => {
    delete process.env[ENV_KEY];
    render(<SupportSection />);

    expect(screen.getByText("Support")).toBeInTheDocument();
    expect(screen.getByText(/being set up/i)).toBeInTheDocument();
    expect(screen.getByText(SUPPORT_EMAIL)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: new RegExp(SUPPORT_EMAIL) })).toHaveAttribute(
      "href",
      expect.stringMatching(/^mailto:/),
    );
    // The #72 rule: no published response target without the channel.
    expect(screen.queryByText(/8pm/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/whatsapp us/i)).not.toBeInTheDocument();
  });

  it("with the number configured: wa.me deep-link and the response target", () => {
    process.env[ENV_KEY] = "923001234567";
    render(<SupportSection />);

    expect(screen.getByRole("link", { name: /whatsapp us/i })).toHaveAttribute(
      "href",
      expect.stringMatching(/^https:\/\/wa\.me\/923001234567\?text=/),
    );
    expect(screen.getByText(/whatsapp replies the same day before 8pm/i)).toBeInTheDocument();
    expect(screen.getByText(SUPPORT_EMAIL)).toBeInTheDocument();
    expect(screen.queryByText(/being set up/i)).not.toBeInTheDocument();
  });

  it("ignores a malformed number (falls back to email-only)", () => {
    process.env[ENV_KEY] = "not-a-number";
    render(<SupportSection />);

    expect(screen.getByText(/being set up/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /whatsapp us/i })).not.toBeInTheDocument();
  });
});
