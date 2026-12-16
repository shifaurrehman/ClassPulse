"use client";

import {
  AlertCircleIcon,
  CheckIcon,
  ClockIcon,
  GlobeIcon,
  InfoIcon,
  Loader2Icon,
  SchoolIcon,
  XIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  createSchoolSchema,
  parseClassPulseError,
  qk,
  TIMEZONES,
  webRoutes,
  type CreateSchoolInput,
} from "@classpulse/shared";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

/** Live local-time preview for the selected timezone (mock: v2 "liveTimeBadge")
 *  — refreshed every 15s while mounted. */
function useTimezoneClock(timeZone: string): string {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, []);
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      month: "short",
      day: "numeric",
    }).format(now);
  } catch {
    return "—";
  }
}

/** Create-school modal (mock: gemini-code-1797419700861 "Improved Modal UI") —
 *  borderless flowing header, live char counter, live timezone clock, inline
 *  divider actions. Logic verbatim: RHF + shared schema, create_school RPC,
 *  timezone autodetect (OQ-02), success redirect. */
export function CreateSchoolDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();

  const form = useForm<CreateSchoolInput>({
    resolver: standardSchemaResolver(createSchoolSchema),
    defaultValues: {
      name: "",
      timezone: typeof Intl !== "undefined"
        ? (Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC") // OQ-02
        : "UTC",
    },
  });
  const timezone = useWatch({ control: form.control, name: "timezone" });
  const name = useWatch({ control: form.control, name: "name" });
  const localTime = useTimezoneClock(timezone ?? "UTC");
  const year = new Date().getFullYear();

  const create = useMutation({
    mutationFn: async (values: CreateSchoolInput) => {
      const { data, error } = await supabase.rpc("create_school", {
        p_name: values.name,
        p_timezone: values.timezone,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (school) => {
      queryClient.invalidateQueries({ queryKey: qk.schools });
      toast.success(`${school.name} is ready.`);
      onOpenChange(false);
      form.reset();
      router.push(webRoutes.dashboard(school.id));
    },
    onError: (err) => {
      toast.error(parseClassPulseError(err).message);
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-w-[460px] gap-0 overflow-hidden rounded-2xl p-0 data-open:animate-[modal-pop_0.22s_cubic-bezier(0.16,1,0.3,1)]"
      >
        {/* Header — flows into the body, no rule */}
        <DialogHeader className="flex-row items-start justify-between gap-4 px-6 pt-6 pb-4">
          <span className="flex items-center gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-brand/25 bg-brand-soft text-brand-text shadow-inner">
              <SchoolIcon aria-hidden="true" className="size-5" />
            </span>
            <span className="flex flex-col">
              <DialogTitle className="text-[17px] font-semibold leading-snug tracking-tight">
                Create a School
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-[13px]">
                Set up a new school workspace
              </DialogDescription>
            </span>
          </span>
          <button
            type="button"
            aria-label="Close modal"
            className="-mr-1 -mt-0.5 grid size-8 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-subtle hover:text-ink-primary"
            onClick={() => onOpenChange(false)}
          >
            <XIcon aria-hidden="true" className="size-4" />
          </button>
        </DialogHeader>

        <form
          onSubmit={form.handleSubmit((values) => create.mutateAsync(values))}
          className="space-y-5 px-6 pb-6"
          noValidate
        >
          {/* Principal callout — dynamic year */}
          <p className="flex items-start gap-3 rounded-xl border border-brand/20 bg-brand-soft p-3.5 text-[12.5px] leading-relaxed text-ink-secondary">
            <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-text" />
            <span>
              You will be assigned as{" "}
              <strong className="font-semibold text-ink-primary">Principal</strong>. An academic
              year for{" "}
              <span className="tabular font-medium text-brand-text">{year}</span> will be created
              automatically.
            </span>
          </p>

          {/* School name — required asterisk + live counter */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="school-name" className="text-[13px] font-medium">
                School name <span className="text-brand-text">*</span>
              </Label>
              <span className="tabular text-[11px] text-ink-muted">{(name ?? "").length} / 100</span>
            </div>
            <Input
              id="school-name"
              placeholder="e.g., Green Valley School"
              maxLength={100}
              className="h-11 rounded-xl bg-canvas"
              {...form.register("name")}
            />
            {form.formState.errors.name && (
              <p className="flex items-center gap-1.5 pt-0.5 text-[12px] text-status-absent-text">
                <AlertCircleIcon aria-hidden="true" className="size-3.5 shrink-0" />
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          {/* Timezone — live clock badge + globe-inset select */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-[13px] font-medium">Timezone</Label>
              <span className="tabular rounded-md bg-brand-soft px-2 py-0.5 text-[11.5px] font-medium text-brand-text">
                {localTime}
              </span>
            </div>
            <div className="relative">
              <GlobeIcon
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-4 text-ink-muted"
              />
              <Select value={timezone} onValueChange={(v) => form.setValue("timezone", v)}>
                <SelectTrigger className="h-11 rounded-xl bg-canvas pl-10">
                  <SelectValue placeholder="Select timezone" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="flex items-start gap-2 pt-1 text-xs text-ink-secondary">
              <ClockIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-ink-muted" />
              <span>
                Attendance can only be submitted on the school&apos;s local date
                <span className="ml-1 inline-block rounded border border-line bg-subtle px-1.5 py-px font-mono text-[10.5px] text-ink-secondary">
                  AR-08
                </span>
              </span>
            </p>
          </div>

          {/* Actions — inline divider row, right-aligned */}
          <div className="flex items-center justify-end gap-2.5 border-t border-line pt-4">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-xl px-4"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="h-10 gap-2 rounded-xl px-5 active:scale-[0.99]"
              disabled={create.isPending}
            >
              {create.isPending ? (
                <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <CheckIcon aria-hidden="true" className="size-4" />
              )}
              {create.isPending ? "Creating…" : "Create School"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
