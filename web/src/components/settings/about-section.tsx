"use client";

import { CheckIcon, CopyIcon, MonitorIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCurrentYear } from "@/lib/api";

/** Settings → read-only school facts (F19), mockup .meta-list + .uuid-box. */
export function AboutSection({
  schoolId,
  schoolName,
  timezone,
}: {
  schoolId: string;
  schoolName: string;
  timezone: string;
}) {
  const year = useCurrentYear(schoolId);
  const [copied, setCopied] = useState(false);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(schoolId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy — select the ID manually.");
    }
  };

  return (
    <Card className="[--card-spacing:0px]">
      {/* Header strip (mockup .card-header) */}
      <div className="flex items-center gap-3 border-b border-line px-5.5 pt-4.5 pb-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-subtle text-brand-text">
          <MonitorIcon aria-hidden="true" className="size-4.5" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ink-primary">
            About this School
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            Verified tenant facts as the server sees them
          </p>
        </div>
      </div>

      {/* Stacked meta-list (mockup .meta-list) */}
      <dl className="flex flex-col gap-3.5 px-5.5 py-5">
        <div className="space-y-1 border-b border-line pb-3">
          <dt className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
            School name
          </dt>
          <dd className="text-[13.5px] font-semibold text-ink-primary">{schoolName}</dd>
        </div>

        <div className="space-y-1 border-b border-line pb-3">
          <dt className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
            Active timezone
          </dt>
          <dd className="font-mono text-[13px] font-semibold text-ink-primary">{timezone}</dd>
        </div>

        <div className="space-y-1 border-b border-line pb-3">
          <dt className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
            School ID (tenant UUID)
          </dt>
          <dd className="mt-0.5 flex items-center justify-between gap-2 rounded-lg border border-line bg-subtle px-2.5 py-2">
            <span className="min-w-0 truncate font-mono text-[11.5px] text-ink-secondary">
              {schoolId}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-6 shrink-0 gap-1 rounded-md px-2 text-[11px] font-medium"
              onClick={copyId}
            >
              {copied ? (
                <CheckIcon aria-hidden="true" className="size-3 text-status-present-text" />
              ) : (
                <CopyIcon aria-hidden="true" className="size-3" />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          </dd>
        </div>

        <div className="space-y-1">
          <dt className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
            Academic year
          </dt>
          <dd className="text-[13.5px] font-semibold tabular text-ink-primary">
            {year.data ? `${year.data.label} (${year.data.starts_on} – ${year.data.ends_on})` : "—"}
          </dd>
        </div>
      </dl>

      {/* Legal links (issue #45: policy linked from Settings) */}
      <div className="border-t border-line px-5.5 py-3.5 text-[12px] text-ink-muted">
        ClassPulse:{" "}
        <Link
          href="/privacy"
          className="font-medium text-ink-secondary transition-colors hover:text-ink-primary hover:underline"
        >
          Privacy policy
        </Link>
        <span aria-hidden="true"> · </span>
        <Link
          href="/terms"
          className="font-medium text-ink-secondary transition-colors hover:text-ink-primary hover:underline"
        >
          Terms of service
        </Link>
      </div>
    </Card>
  );
}
