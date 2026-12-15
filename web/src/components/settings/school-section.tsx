"use client";

import {
  parseClassPulseError,
  qk,
  TIMEZONES,
  type Role,
} from "@classpulse/shared";
import { SchoolIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSchoolStore } from "@/lib/school-store";

/** Settings → School Profile & Calendar (F19/AD-21) — principals only (RLS-enforced). */
export function SchoolSection({
  schoolId,
  initialName,
  initialTimezone,
  role,
}: {
  schoolId: string;
  initialName: string;
  initialTimezone: string;
  role: Role;
}) {
  const supabase = getSupabaseBrowserClient();
  const queryClient = useQueryClient();
  const router = useRouter();
  const setActive = useSchoolStore((s) => s.setActive);
  const active = useSchoolStore((s) => s.active);
  const isPrincipal = role === "principal";

  // Drafts are null until edited — the effective value derives from the
  // initial props, so a late-hydrating store (hard reload) flows through
  // without an effect sync.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [timezoneDraft, setTimezoneDraft] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const name = nameDraft ?? initialName;
  const timezone = timezoneDraft ?? initialTimezone;

  const timezoneChanged = timezone !== initialTimezone;
  const nameChanged = name.trim() !== initialName && name.trim().length > 0;

  // After any school-profile change: clear caches, sync the workspace store,
  // and let the server layout re-read the school row (AD-21).
  const refreshSchoolContext = async (nextName: string, nextTimezone: string) => {
    queryClient.removeQueries({ queryKey: qk.schoolTree });
    await queryClient.invalidateQueries({ queryKey: qk.schools });
    if (active) {
      setActive({ ...active, schoolName: nextName, timezone: nextTimezone });
    }
    router.refresh();
  };

  const save = useMutation({
    mutationFn: async () => {
      const trimmed = name.trim();
      if (trimmed.length === 0 || trimmed.length > 100) {
        throw new Error("School name must be 1–100 characters.");
      }
      if (nameChanged) {
        const { error } = await supabase
          .from("schools")
          .update({ name: trimmed })
          .eq("id", schoolId);
        if (error) throw error;
      }
    },
    onSuccess: async () => {
      if (timezoneChanged) {
        // AD-21: timezone changes redefine "today" — confirm before applying.
        setConfirmOpen(true);
        return;
      }
      toast.success("School details saved.");
      await refreshSchoolContext(name.trim(), timezone);
    },
    onError: (err) =>
      toast.error(
        err instanceof Error && err.message.startsWith("School name")
          ? err.message
          : parseClassPulseError(err).message,
      ),
  });

  const applyTimezone = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("schools")
        .update({ timezone })
        .eq("id", schoolId);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(`Timezone set to ${timezone}.`);
      setConfirmOpen(false);
      await refreshSchoolContext(name.trim(), timezone);
    },
    onError: (err) => {
      setConfirmOpen(false);
      toast.error(parseClassPulseError(err).message);
    },
  });

  return (
    <Card className="[--card-spacing:0px]">
      {/* Header strip (mockup .card-header) */}
      <div className="flex items-center gap-3 border-b border-line px-5.5 pt-4.5 pb-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-subtle text-brand-text">
          <SchoolIcon aria-hidden="true" className="size-4.5" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ink-primary">
            School Profile &amp; Calendar
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            {isPrincipal
              ? "Public school identity and attendance cutoff timezone"
              : "Only principals can change School settings"}
          </p>
        </div>
      </div>

      {/* Body (mockup .form-grid-2: name + timezone side by side) */}
      <div
        className={`grid gap-4 px-5.5 pt-5 sm:grid-cols-2 ${isPrincipal ? "" : "pointer-events-none opacity-60"}`}
      >
        <div className="space-y-1.5">
          <Label htmlFor="school-name">School name</Label>
          <Input
            id="school-name"
            value={name}
            disabled={!isPrincipal}
            onChange={(e) => setNameDraft(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="school-timezone">Timezone</Label>
          <Select value={timezone} disabled={!isPrincipal} onValueChange={setTimezoneDraft}>
            <SelectTrigger id="school-timezone">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIMEZONES.map((tz) => (
                <SelectItem key={tz} value={tz}>
                  {tz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Footer */}
      {isPrincipal && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-subtle px-5.5 py-3">
          <span className="text-xs text-ink-muted">
            Attendance always uses the School&apos;s local date (AR-08).
          </span>
          <Button
            size="sm"
            className="h-9 rounded-lg px-3.5 text-[13px] font-semibold"
            disabled={save.isPending || (!nameChanged && !timezoneChanged)}
            onClick={() => save.mutate()}
          >
            {save.isPending ? "Saving…" : "Save school details"}
          </Button>
        </div>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change the School timezone?</AlertDialogTitle>
            <AlertDialogDescription>
              This changes which day counts as “today” for attendance — the dashboard, day view,
              and submission windows will shift to {timezone}. Submitted history is not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => applyTimezone.mutate()}>
              Change timezone
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
