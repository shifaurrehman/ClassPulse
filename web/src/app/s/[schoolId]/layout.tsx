import { redirect } from "next/navigation";

import type { Role } from "@classpulse/shared";

import { getSupabaseServerClient } from "@/lib/supabase/server";
import { SchoolShell } from "./school-shell";

// Membership is resolved per request — never prerenderable (F05).
export const dynamic = "force-dynamic";

export default async function SchoolLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ schoolId: string }>;
}) {
  const { schoolId } = await params;
  const supabase = await getSupabaseServerClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    redirect(`/login?next=${encodeURIComponent(`/s/${schoolId}/dashboard`)}`);
  }

  // F05: role derives from this School's Membership, server-side, per request.
  const { data: membership } = await supabase
    .from("school_memberships")
    .select("role, school:schools(id, name, timezone), profile:profiles(display_name)")
    .eq("school_id", schoolId)
    .eq("profile_id", session.user.id)
    .maybeSingle();

  if (!membership) {
    // Not a member of this School — the URL is not authorization.
    redirect("/schools");
  }

  // PostgREST joins return an array for the nested object.
  const schoolRow = membership.school as unknown as {
    id: string;
    name: string;
    timezone: string;
  }[];
  const school = Array.isArray(schoolRow) ? schoolRow[0] : schoolRow;

  const profileRow = (membership as { profile?: { display_name?: string | null }[] | { display_name?: string | null } | null })
    .profile;
  const displayName = (
    Array.isArray(profileRow) ? profileRow[0]?.display_name : profileRow?.display_name
  );

  return (
    <SchoolShell
      schoolId={school.id}
      schoolName={school.name}
      timezone={school.timezone}
      role={membership.role as Role}
      email={session.user.email ?? ""}
      displayName={displayName ?? null}
    >
      {children}
    </SchoolShell>
  );
}
