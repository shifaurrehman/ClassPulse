"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  parseClassPulseError,
  qk,
  webRoutes,
  type CreateSchoolInput,
  createSchoolSchema,
  type Role,
  TIMEZONES,
} from "@classpulse/shared";

import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { useAuth } from "@/lib/auth-context";
import { useClearSchoolCache, useMySchools } from "@/lib/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

function SchoolCard({ membership }: { membership: { id: string; role: Role; school: { id: string; name: string; timezone: string } } }) {
  const router = useRouter();
  const clearCache = useClearSchoolCache();
  return (
    <Card
      className="cursor-pointer transition-colors hover:border-primary/60"
      onClick={() => {
        // FR-SCHOOL-06: entering a workspace clears the previous caches
        clearCache();
        router.push(webRoutes.dashboard(membership.school.id));
      }}
    >
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{membership.school.name}</CardTitle>
        <CardDescription>
          {membership.role === "principal" ? "Principal" : "Teacher"} · {membership.school.timezone}
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">Open workspace →</CardContent>
    </Card>
  );
}

function CreateSchoolDialog() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const supabase = getSupabaseBrowserClient();
  const [open, setOpen] = useState(false);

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
      setOpen(false);
      form.reset();
      router.push(webRoutes.dashboard(school.id));
    },
    onError: (err) => {
      toast.error(parseClassPulseError(err).message);
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Create a School</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a School</DialogTitle>
          <DialogDescription>
            You become its Principal. An academic year for the current calendar year is created automatically.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={form.handleSubmit((values) => create.mutateAsync(values))}
          className="space-y-3"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="school-name">School name</Label>
            <Input id="school-name" placeholder="Green Valley School" {...form.register("name")} />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Timezone</Label>
            <Select
              value={timezone}
              onValueChange={(v) => form.setValue("timezone", v)}
            >
              <SelectTrigger>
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
            <p className="text-[11px] text-muted-foreground">
              Attendance can only be submitted on the School&apos;s local date (AR-08).
            </p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create School"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function SchoolsPage() {
  const { session, loading, signOut } = useAuth();
  const { data: memberships, isLoading } = useMySchools();

  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <span className="font-semibold">ClassPulse</span>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <ThemeToggle />
            <span>{session?.user?.email}</span>
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">My Schools</h1>
            <p className="text-sm text-muted-foreground">
              Your Schools and your role in each.
            </p>
          </div>
          <CreateSchoolDialog />
        </div>

        {loading || isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (memberships ?? []).length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              You don&apos;t belong to any School yet. Create one, or ask a Principal to invite you by email.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {(memberships ?? []).map((m) => (
              <SchoolCard key={m.id} membership={m} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
