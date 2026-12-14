import type { Role } from "@classpulse/shared";

import { useSchoolStore } from "./school-store";

describe("useSchoolStore (workspace selection only — never authorization)", () => {
  beforeEach(() => {
    useSchoolStore.getState().clear();
  });

  it("starts with no active school", () => {
    expect(useSchoolStore.getState().active).toBeNull();
  });

  it("setActive stores the workspace context and clear empties it", () => {
    const school = {
      schoolId: "b39b094f-257d-4a17-abee-78fbefc03fc6",
      schoolName: "Demo Valley School",
      role: "teacher" as Role,
      timezone: "Asia/Karachi",
    };
    useSchoolStore.getState().setActive(school);
    expect(useSchoolStore.getState().active).toEqual(school);

    useSchoolStore.getState().clear();
    expect(useSchoolStore.getState().active).toBeNull();
  });
});
