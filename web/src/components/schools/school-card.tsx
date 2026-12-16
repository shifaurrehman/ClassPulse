"use client";

import { SchoolIcon } from "lucide-react";
import { useRouter } from "next/navigation";

import { roleLabel, webRoutes } from "@classpulse/shared";

import { cn } from "cn";

import { useClearSchoolCache } from "@/lib/api";

/** One school workspace card (mock: gemini-code .school-card). `footerNote`
 *  is "Member since {Mon YYYY}" for real memberships or the sample stats in
 *  preview mode; sample cards never navigate — they toast instead. */
export function SchoolCard({
  schoolId,
  name,
  timezone,
  role,
  footerNote,
  sample = false,
  onSampleClick,
}: {
  schoolId: string;
  name: string;
  timezone: string;
  role: Parameters<typeof roleLabel>[0];
  footerNote: string;
  sample?: boolean;
  /** Preview cards toast instead of navigating. */
  onSampleClick?: () => void;
}) {
  const router = useRouter();
  const clearCache = useClearSchoolCache();

  return (
    <button
      type="button"
      onClick={() => {
        if (sample) {
          onSampleClick?.();
          return;
        }
        // FR-SCHOOL-06: entering a workspace clears the previous caches.
        clearCache();
        router.push(webRoutes.dashboard(schoolId));
      }}
      className={cn(
        "flex cursor-pointer flex-col justify-between gap-4.5 rounded-[14px] border border-line bg-surface p-5 px-5.5 text-left shadow-card",
        "transition-[border-color,transform] duration-150 hover:-translate-y-0.5 hover:border-brand/30",
      )}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="flex items-center gap-3">
          <span className="grid size-[42px] shrink-0 place-items-center rounded-[11px] border border-brand/30 bg-brand-soft text-brand-text">
            <SchoolIcon aria-hidden="true" className="size-5" />
          </span>
          <span className="flex flex-col">
            <span className="text-base font-semibold text-ink-primary">{name}</span>
            <span className="tabular mt-0.5 text-xs text-ink-muted">{timezone}</span>
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          {sample && (
            <span className="rounded-full border border-line bg-subtle px-2.5 py-1 text-[11.5px] font-semibold text-ink-secondary">
              Sample
            </span>
          )}
          <span className="rounded-full border border-brand/30 bg-brand-soft px-2.5 py-1 text-[11.5px] font-semibold text-brand-text">
            {roleLabel(role)}
          </span>
        </span>
      </span>
      <span className="flex items-center justify-between border-t border-line pt-3.5 text-[12.5px] text-ink-secondary">
        <span className="tabular">{footerNote}</span>
        <span className="inline-flex items-center gap-1 font-semibold text-brand-text">
          Open dashboard
          <span aria-hidden="true">→</span>
        </span>
      </span>
    </button>
  );
}
