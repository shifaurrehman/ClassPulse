"use client";

import { roleLabel } from "@classpulse/shared";
import { useParams } from "next/navigation";

import { AboutSection } from "@/components/settings/about-section";
import { AccountSection } from "@/components/settings/account-section";
import { AppearanceSection } from "@/components/settings/appearance-section";
import { BillingSection } from "@/components/settings/billing-section";
import { SchoolSection } from "@/components/settings/school-section";
import { SupportSection } from "@/components/settings/support-section";
import { useAuth } from "@/lib/auth-context";
import { useSchoolStore } from "@/lib/school-store";

export default function SettingsPage() {
  const { schoolId } = useParams<{ schoolId: string }>();
  const active = useSchoolStore((s) => s.active);
  const { session } = useAuth();
  const role = active?.role ?? "teacher";

  const displayName = (session?.user.user_metadata?.display_name as string | undefined) ?? "";

  return (
    <div className="space-y-6">
      {/* Mockup .page-header: bordered header with role badge aligned to the baseline */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4.5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-[13.5px] text-ink-secondary">
            Manage your personal credentials, interface appearance, and school workspace
            configuration
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand-text">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
          {roleLabel(role)} Access
        </span>
      </div>

      {/* Two-column layout (mockup .settings-grid): Account + School on the
          left, Appearance + About on the right — two cards per side.
          Mockup keeps two columns down to 1081px. */}
      <div className="grid items-start gap-5 min-[1081px]:grid-cols-[1.55fr_1fr]">
        {/* min-w-0: grid items default to min-width:auto, which refuses to
            shrink below content min-content and overflowed phones (384px card
            in a 358px track). */}
        <div className="min-w-0 space-y-5">
          <AccountSection initialName={displayName} role={role} />
          <SchoolSection
            schoolId={schoolId}
            initialName={active?.schoolName ?? ""}
            initialTimezone={active?.timezone ?? "UTC"}
            role={role}
          />
        </div>
        <div className="min-w-0 space-y-5">
          <AppearanceSection />
          <AboutSection
            schoolId={schoolId}
            schoolName={active?.schoolName ?? "—"}
            timezone={active?.timezone ?? "—"}
          />
          {/* #49: the support channel — email always, WhatsApp + response
              target once the operator number is configured. */}
          <SupportSection />
        </div>
      </div>

      {/* Billing spans the full width below the grid (AD-24 / F20). */}
      <div className="mt-5">
        <BillingSection schoolId={schoolId} role={role} />
      </div>
    </div>
  );
}
