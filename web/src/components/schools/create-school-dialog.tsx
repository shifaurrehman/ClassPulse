"use client";

import { CheckIcon, ClockIcon, InfoIcon, SchoolIcon } from "lucide-react";
import { useRouter } from "next/navigation";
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

/** Create-school modal (mock: school-creation.html) — icon-tile header,
 *  Principal info-callout, policy-note, elevated footer bar. Logic verbatim:
 *  RHF + shared schema, create_school RPC (academic year auto-created),
 *  timezone autodetect (OQ-02), success redirect. `open` controlled so the
 *  empty-state CTA can open it too. */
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
      <DialogContent className="max-w-[480px] gap-0 overflow-hidden rounded-[18px] p-0 data-open:animate-[modal-pop_0.2s_cubic-bezier(0.16,1,0.3,1)]">
        <DialogHeader className="flex-row items-start justify-between gap-3.5 border-b border-line px-6 pt-5 pb-4">
          <span className="flex items-center gap-3">
            <span className="grid size-[38px] shrink-0 place-items-center rounded-[10px] border border-brand/30 bg-brand-soft text-brand-text">
              <SchoolIcon aria-hidden="true" className="size-[19px]" />
            </span>
            <span className="flex flex-col">
              <DialogTitle className="text-[17px] font-bold tracking-tight">
                Create a School
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-[12.5px]">
                Set up a new school workspace
              </DialogDescription>
            </span>
          </span>
        </DialogHeader>

        <form
          onSubmit={form.handleSubmit((values) => create.mutateAsync(values))}
          noValidate
        >
          <div className="flex flex-col gap-4.5 px-6 py-5">
            <p className="flex items-start gap-2.5 rounded-[10px] border border-line border-l-[3px] border-l-brand bg-subtle px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-secondary">
              <InfoIcon aria-hidden="true" className="mt-px size-4 shrink-0 text-brand-text" />
              <span>
                You become its <strong className="font-semibold text-ink-primary">Principal</strong>.
                An academic year for the current calendar year is created automatically.
              </span>
            </p>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="school-name" className="text-[13px] font-semibold">
                School name
              </Label>
              <Input
                id="school-name"
                placeholder="e.g., Green Valley School"
                className="h-11 border-[1.5px] bg-canvas"
                {...form.register("name")}
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-semibold">Timezone</Label>
              <Select value={timezone} onValueChange={(v) => form.setValue("timezone", v)}>
                <SelectTrigger className="h-11 border-[1.5px] bg-canvas">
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
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                <ClockIcon aria-hidden="true" className="size-[13px]" />
                Attendance can only be submitted on the School&apos;s local date (AR-08)
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-line bg-subtle px-6 py-3.5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="gap-1.5" disabled={create.isPending}>
              {create.isPending ? (
                "Creating…"
              ) : (
                <>
                  <CheckIcon aria-hidden="true" className="size-3.5" />
                  Create School
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
