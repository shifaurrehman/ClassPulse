"use client";

import { useParams } from "next/navigation";

import { roleLabel } from "@classpulse/shared";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSchoolStore } from "@/lib/school-store";

export default function SettingsPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const active = useSchoolStore((s) => s.active);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">School facts and workspace preferences.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">This School</CardTitle>
          <CardDescription>Attendance always uses the School&apos;s local date.</CardDescription>
        </CardHeader>
        <CardContent className="pb-(--card-spacing)">
          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-ink-muted">School name</dt>
              <dd className="text-sm font-medium text-ink-primary">{active?.schoolName ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">School ID</dt>
              <dd className="break-all text-sm tabular text-ink-secondary">{schoolId}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Timezone</dt>
              <dd className="text-sm text-ink-primary">{active?.timezone ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">Your role</dt>
              <dd className="text-sm text-ink-primary">
                {active?.role ? roleLabel(active.role) : "—"}
              </dd>
            </div>
          </dl>
          <p className="mt-6 border-t border-line pt-4 text-xs text-ink-muted">
            More settings — renaming the School, managing academic years — are on the way.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
