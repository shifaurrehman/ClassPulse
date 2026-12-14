// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

const updatePayload = vi.fn();
const eqChain = vi.fn(async () => ({ error: null }));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => ({
    from: () => ({
      update: (payload: unknown) => {
        updatePayload(payload);
        return { eq: eqChain };
      },
    }),
  }),
}));

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    session: { user: { id: "u1", email: "principal@demo.test", user_metadata: {} } },
  }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { AccountSection } from "./account-section";

function renderWithProviders(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("AccountSection", () => {
  beforeEach(() => {
    updatePayload.mockClear();
    eqChain.mockClear();
  });

  it("prefills the display name and workspace role", () => {
    renderWithProviders(<AccountSection initialName="Priya Principal" role="principal" />);
    expect(screen.getByDisplayValue("Priya Principal")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Principal (Administrator)")).toBeDisabled();
  });

  it("keeps Save name disabled until the field is dirty", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AccountSection initialName="Priya Principal" role="principal" />);
    const save = screen.getByRole("button", { name: /save name/i });
    expect(save).toBeDisabled();

    await user.type(screen.getByLabelText(/display name/i), "!");
    expect(save).toBeEnabled();
  });

  it("saves the trimmed display name to the profile", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AccountSection initialName="Priya Principal" role="principal" />);
    await user.clear(screen.getByLabelText(/display name/i));
    await user.type(screen.getByLabelText(/display name/i), "  Priya P  ");
    await user.click(screen.getByRole("button", { name: /save name/i }));

    expect(updatePayload).toHaveBeenCalledWith({ display_name: "Priya P" });
    expect(eqChain).toHaveBeenCalledWith("id", "u1");
  });

  it("teachers see the plain role, not (Administrator)", () => {
    renderWithProviders(<AccountSection initialName="Taylor" role="teacher" />);
    expect(screen.getByDisplayValue("Teacher")).toBeInTheDocument();
  });
});
