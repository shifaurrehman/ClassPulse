"use client";

import { create } from "zustand";

import type { Role } from "@classpulse/shared";

/**
 * The active School selection — UI context ONLY (GLOSSARY: Workspace).
 * Never an authorization fact: every server call re-derives access from
 * auth.uid() + school_memberships (BD-04). The timezone is carried for
 * display purposes (AR-08 dates are always re-derived server-side).
 */
interface SchoolSelection {
  schoolId: string;
  schoolName: string;
  role: Role;
  timezone: string;
}

interface SchoolStore {
  active: SchoolSelection | null;
  setActive: (selection: SchoolSelection | null) => void;
  clear: () => void;
}

export const useSchoolStore = create<SchoolStore>((set) => ({
  active: null,
  setActive: (selection) => set({ active: selection }),
  clear: () => set({ active: null }),
}));
