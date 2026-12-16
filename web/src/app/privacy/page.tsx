import type { Metadata } from "next";

import { PrivacyPage } from "@/components/legal/privacy-page";

// Public legal route (issue #45): reads no session, so it prerenders — the
// proxy keeps it reachable for logged-out visitors.
const TITLE = "ClassPulse — Privacy policy";
const DESCRIPTION =
  "What ClassPulse collects (accounts, schools, students, attendance, billing), where it is hosted — Supabase ap-south-1 (Mumbai), Vercel, Resend — how it is protected, and how to request deletion.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
  },
};

export default function PrivacyRoute() {
  return <PrivacyPage />;
}
