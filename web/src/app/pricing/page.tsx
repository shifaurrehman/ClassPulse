import type { Metadata } from "next";

import {
  ANNUAL_MONTHS_BILLED,
  PRICE_PER_STUDENT,
  TRIAL_DAYS,
} from "@classpulse/shared";

import { PricingPage } from "@/components/pricing/pricing-page";

// Public marketing route (issue #43): reads no session, so it prerenders —
// the proxy keeps it reachable for logged-out visitors.
const MONTHS_FREE = 12 - ANNUAL_MONTHS_BILLED;
const TITLE = `ClassPulse pricing — PKR ${PRICE_PER_STUDENT} per student / month`;
const DESCRIPTION = `One linear rate for every school: PKR ${PRICE_PER_STUDENT} per student, per month — pre-sized packages, exact custom plans, annual billing with ${MONTHS_FREE} months free, and a ${TRIAL_DAYS}-day free trial. No card required.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
  },
};

export default function PricingRoute() {
  return <PricingPage />;
}
