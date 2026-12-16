import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LandingPage } from "@/components/landing/landing-page";
import { getSupabaseServerClient } from "@/lib/supabase/server";

// Public root (issue #42): signed-in users keep going straight to their
// schools; everyone else gets the landing. Reads the session cookie, so the
// route is never prerenderable.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ClassPulse — attendance your teachers will actually submit",
  description:
    "School attendance for schools and tuition centres: 15-minute setup, roll call in seconds on any phone, dashboards and audit-ready reports. PKR 10 per student / month, 30-day free trial.",
  openGraph: {
    title: "ClassPulse — attendance your teachers will actually submit",
    description:
      "Set up in 15 minutes — no training, no IT. Teachers mark the roll in seconds from any phone.",
    type: "website",
  },
};

export default async function Home() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session) redirect("/schools");

  return <LandingPage />;
}
