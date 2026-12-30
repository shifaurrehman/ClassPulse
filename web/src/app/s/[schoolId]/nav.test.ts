import { describe, expect, it } from "vitest";

import { navFor } from "./nav";

const SID = "b39b094f-257d-4a17-abee-78fbefc03fc6";

describe("navFor (F16 role-aware navigation)", () => {
  it("gives principals the full eight-item nav in order", () => {
    expect(navFor(SID, "principal").map((i) => i.label)).toEqual([
      "Dashboard",
      "Classes",
      "Students",
      "Teachers",
      "Fees",
      "Attendance",
      "Reports",
      "Settings",
    ]);
  });

  it("gives vice principals exactly the principal nav", () => {
    expect(navFor(SID, "vice_principal").map((i) => i.label)).toEqual(
      navFor(SID, "principal").map((i) => i.label),
    );
  });

  it("hides Students, Teachers, Fees, and Reports from teachers (read-only web; fees are office-only, AD-28)", () => {
    const labels = navFor(SID, "teacher").map((i) => i.label);
    expect(labels).toEqual(["Dashboard", "Classes", "Attendance", "Settings"]);
  });

  it("builds school-scoped hrefs", () => {
    for (const item of navFor(SID, "principal")) {
      expect(item.href).toContain(`/s/${SID}/`);
    }
  });
});
