"use client";

import type { ReactNode } from "react";
import { ArrowLeftIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Breadcrumb header for report drill-downs: back chip + title + actions. */
export function DrilldownHeader({
  backLabel,
  onBack,
  title,
  subtitle,
  actions,
}: {
  backLabel: string;
  onBack: () => void;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 h-8 gap-1.5 px-2 text-[13px] text-ink-secondary"
          onClick={onBack}
        >
          <ArrowLeftIcon aria-hidden="true" className="size-3.5" />
          {backLabel}
        </Button>
        <h2 className="font-display truncate text-xl font-semibold tracking-tight text-ink-primary">
          {title}
        </h2>
        {subtitle ? <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
