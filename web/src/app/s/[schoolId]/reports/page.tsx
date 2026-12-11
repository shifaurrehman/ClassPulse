"use client";

import { ChartColumnIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Reports</h1>
        <p className="text-sm text-muted-foreground">Attendance trends and exports for this School.</p>
      </div>

      <Card>
        <CardContent className="pb-(--card-spacing)">
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
              <ChartColumnIcon aria-hidden="true" className="size-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-ink-primary">Reports are on the way</p>
              <p className="text-sm text-ink-secondary">
                Exportable attendance trends and per-class summaries will live here.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
