"use client";

import { LogOutIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { SegmentedThemeToggle } from "@/components/auth/segmented-theme-toggle";
import { CreateSchoolDialog } from "@/components/schools/create-school-dialog";
import { SchoolsEmptyState } from "@/components/schools/empty-state";
import { SchoolCard } from "@/components/schools/school-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-context";
import { useMySchools } from "@/lib/api";

/** Mock's demo schools — preview-only, clearly Sample-marked, never navigate. */
const SAMPLE_SCHOOLS = [
  {
    schoolId: "sample-demo-valley",
    name: "Demo Valley School",
    timezone: "Asia/Karachi",
    role: "principal" as const,
    footerNote: "4 classes · 16 students",
  },
  {
    schoolId: "sample-lahore-grammar",
    name: "Lahore Grammar North",
    timezone: "Asia/Karachi",
    role: "teacher" as const,
    footerNote: "2 assigned classes",
  },
];

function memberSince(iso: string): string {
  return `Member since ${new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })}`;
}

export default function SchoolsPage() {
  const { session, loading, signOut } = useAuth();
  const { data: memberships, isLoading } = useMySchools();
  const [createOpen, setCreateOpen] = useState(false);
  const [preview, setPreview] = useState(false);

  const email = session?.user?.email ?? "your email";
  const hasSchools = (memberships ?? []).length > 0;
  const showEmptyState = !loading && !isLoading && !hasSchools;

  return (
    <div className="flex min-h-screen flex-col">
      {/* Topbar */}
      <header className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="mx-auto flex h-16 w-full max-w-[1080px] items-center justify-between px-4 sm:px-8">
          <span className="flex items-center gap-2.5 text-[16.5px] font-bold tracking-tight text-ink-primary">
            <span className="grid size-7 place-items-center rounded-lg border border-brand/30 bg-brand-soft">
              <span className="size-[7px] rounded-full bg-brand shadow-[0_0_10px_var(--brand-primary)]" />
            </span>
            ClassPulse
          </span>
          <div className="flex items-center gap-3">
            <SegmentedThemeToggle />
            <span className="hidden items-center gap-2.5 rounded-full border border-line bg-subtle py-1 pr-3 pl-1.25 text-[12.5px] text-ink-secondary sm:flex">
              <span className="grid size-6 place-items-center rounded-full border border-brand/30 bg-brand-soft text-[11px] font-bold text-brand-text">
                {email.slice(0, 1).toUpperCase()}
              </span>
              {email}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="h-8.5 gap-1.5 px-3 text-[12.5px]"
              onClick={() => void signOut()}
            >
              <LogOutIcon aria-hidden="true" className="size-3.5" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="mx-auto w-full max-w-[1080px] flex-1 px-4 pt-10 pb-16 sm:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[26px] font-bold tracking-tight text-ink-primary">
              My Schools
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Select an institution workspace to manage attendance, or create a new school
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {showEmptyState && (
              <Button variant="outline" onClick={() => setPreview((v) => !v)}>
                {preview ? "Reset to empty state" : "Preview with sample school"}
              </Button>
            )}
            <Button
              className="gap-1.5 transition-transform hover:-translate-y-0.5 active:translate-y-0"
              onClick={() => setCreateOpen(true)}
            >
              <PlusIcon aria-hidden="true" className="size-[15px]" />
              Create a School
            </Button>
          </div>
        </div>

        {loading || isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-[148px] rounded-[14px]" />
            <Skeleton className="h-[148px] rounded-[14px]" />
          </div>
        ) : hasSchools ? (
          <div className="grid gap-4 md:grid-cols-2">
            {(memberships ?? []).map((m) => (
              <SchoolCard
                key={m.id}
                schoolId={m.school.id}
                name={m.school.name}
                timezone={m.school.timezone}
                role={m.role}
                footerNote={memberSince(m.created_at)}
              />
            ))}
          </div>
        ) : preview ? (
          <div className="grid gap-4 md:grid-cols-2">
            {SAMPLE_SCHOOLS.map((s) => (
              <SchoolCard
                key={s.schoolId}
                {...s}
                sample
                onSampleClick={() =>
                  toast.info("Preview only — create a school to get started.")
                }
              />
            ))}
          </div>
        ) : (
          <SchoolsEmptyState
            email={email}
            onCreate={() => setCreateOpen(true)}
            onPreview={() => setPreview(true)}
          />
        )}
      </main>

      <CreateSchoolDialog open={createOpen} onOpenChange={setCreateOpen} />
    </div>
  );
}
