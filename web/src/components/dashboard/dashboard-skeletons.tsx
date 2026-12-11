"use client";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the dashboard's final geometry exactly so load-in causes no shift. */

export function KpiRowSkeleton({ tiles = 4 }: { tiles?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: tiles }, (_, i) => (
        <Card key={i} size="sm" className="gap-1">
          <div className="flex items-center gap-2.5 px-(--card-spacing) pt-(--card-spacing)">
            <Skeleton className="size-8 rounded-lg" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="px-(--card-spacing) pb-(--card-spacing)">
            <Skeleton className="h-9 w-20" />
          </div>
        </Card>
      ))}
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <Card className="flex-1">
      <div className="space-y-2 px-(--card-spacing) pt-(--card-spacing)">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-52" />
      </div>
      <div className="px-(--card-spacing) pb-(--card-spacing) pt-4">
        <Skeleton className="h-[260px] w-full" />
      </div>
    </Card>
  );
}

export function FeedSkeleton() {
  return (
    <Card>
      <div className="space-y-2 px-(--card-spacing) pt-(--card-spacing)">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-48" />
      </div>
      <div className="space-y-4 px-(--card-spacing) pb-(--card-spacing) pt-4">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="size-7 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function TableSkeleton({ rows = 4, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <Card>
      <div className="space-y-2 px-(--card-spacing) pt-(--card-spacing)">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-3 w-48" />
      </div>
      <div className="space-y-2.5 px-(--card-spacing) pb-(--card-spacing) pt-4">
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="flex items-center gap-4">
            {Array.from({ length: cols }, (_, c) => (
              <Skeleton key={c} className={c === 0 ? "h-4 flex-1" : "h-4 w-12"} />
            ))}
          </div>
        ))}
      </div>
    </Card>
  );
}
