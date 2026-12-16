import type { Metadata } from "next";

import { TermsPage } from "@/components/legal/terms-page";

// Public legal route (issue #46): reads no session, so it prerenders — the
// proxy keeps it reachable for logged-out visitors.
const TITLE = "ClassPulse — Terms of service";
const DESCRIPTION =
  "The terms for using ClassPulse: the 30-day free trial, the grace period, and the billing ladder disclosed in plain language — unpaid past grace blocks only new attendance submissions; history, reports, and management stay available.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
  },
};

export default function TermsRoute() {
  return <TermsPage />;
}
