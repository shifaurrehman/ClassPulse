import type { Metadata } from "next";

import { InstallPage } from "@/components/install/install-page";

// Public install route (issue #44): reads no session, so it prerenders — the
// proxy keeps it reachable for logged-out visitors.
const TITLE = "ClassPulse — Install the Android app";
const DESCRIPTION =
  "Install ClassPulse on any Android phone: download the APK, allow the install once, and sign in with the email your principal invited. Step-by-step instructions that work in any phone browser.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
  },
};

export default function InstallRoute() {
  return <InstallPage />;
}
