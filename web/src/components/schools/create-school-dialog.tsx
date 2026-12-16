"use client";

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

/** Create-school modal (mock: gemini-code .modal) — logic identical to the
 *  previous inline dialog: RHF + shared schema, create_school RPC, academic
 *  year auto-created by the RPC, redirect into the new workspace. `open` is
 *  controlled so the empty-state CTA can open it too. */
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
      <DialogContent className="max-w-[440px] gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-line px-5.5 py-4.5">
          <DialogTitle className="text-base font-semibold">Create a New School</DialogTitle>
          <DialogDescription className="text-[13px]">
            You become its Principal. An academic year for the current calendar year is created
            automatically.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={form.handleSubmit((values) => create.mutateAsync(values))}
          noValidate
        >
          <div className="flex flex-col gap-4 px-5.5 py-5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="school-name">School name</Label>
              <Input
                id="school-name"
                placeholder="e.g., Beaconhouse Campus IV"
                className="h-11 bg-canvas"
                {...form.register("name")}
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Attendance timezone</Label>
              <Select value={timezone} onValueChange={(v) => form.setValue("timezone", v)}>
                <SelectTrigger className="h-11 bg-canvas">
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
              <p className="text-[11px] text-ink-muted">
                Attendance can only be submitted on the School&apos;s local date (AR-08).
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2.5 border-t border-line bg-subtle px-5.5 py-3.5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create workspace"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
