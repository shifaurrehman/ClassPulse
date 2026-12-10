import { create } from "zustand";

import type { Role } from "@classpulse/shared";

interface ActiveSchool {
  schoolId: string;
  schoolName: string;
  role: Role;
  timezone: string;
}

interface SchoolStore {
  active: ActiveSchool | null;
  setActive: (school: ActiveSchool | null) => void;
  clear: () => void;
}

export const useSchoolStore = create<SchoolStore>((set) => ({
  active: null,
  setActive: (active) => set({ active }),
  clear: () => set({ active: null }),
}));
