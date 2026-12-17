import Link from "next/link";
import { ArrowRightIcon, DownloadIcon } from "lucide-react";

import { SiteFooter, SiteNav } from "@/components/landing/site-chrome";
import { Button } from "@/components/ui/button";

/** Public teacher install page (issue #44). The page IS the install path —
 *  phone-browser-first, server-rendered on the tokens. The APK link points
 *  at the latest EAS preview-build artifact shipped by the manual EAS
 *  release workflow (issue #47); update APK_URL + APK_UPDATED together on
 *  each release, and #52 later swaps the link for the Play Store listing. */

/** Latest EAS preview build (32a8589c, shipped by the EAS release workflow
 *  run 50013976913 on 2026-12-17). The link opens Expo's install page —
 *  one tap on Install there downloads the APK. Per release: dispatch the
 *  workflow, then update APK_URL + APK_UPDATED together; #52 later swaps
 *  this for the Play Store listing. */
const APK_URL =
  "https://expo.dev/accounts/shifaurrehman/projects/classpulse/builds/32a8589c-a681-48d0-8cf9-fa4398c1fdbd";
const APK_UPDATED = "17 December 2026";

const STEPS = [
  {
    n: 1,
    title: "Download the app",
    sub: "Tap the button above on this phone — it opens the app's download page; tap Install there and the APK downloads.",
  },
  {
    n: 2,
    title: "Open the downloaded file",
    sub: "Tap the file in your browser's downloads list or the completed-download notification.",
  },
  {
    n: 3,
    title: "Allow installs from your browser",
    sub: "Android asks once, because the app isn't on the Play Store yet: choose Settings and allow installs from this source. This is a normal Android step.",
  },
  {
    n: 4,
    title: "Install",
    sub: "Tap Install and give it a few seconds.",
  },
  {
    n: 5,
    title: "Sign in",
    sub: "Open ClassPulse and sign in with the email your principal used to invite you.",
  },
] as const;

export function InstallPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <SiteNav />
      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-line">
          {/* Ambient emerald glows + architectural grid (landing treatment) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(circle at 18% 22%, rgba(5, 150, 105, 0.12), transparent 48%), radial-gradient(circle at 85% 85%, rgba(5, 150, 105, 0.07), transparent 45%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundSize: "36px 36px",
              backgroundImage:
                "linear-gradient(to right, rgba(128, 128, 128, 0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(128, 128, 128, 0.05) 1px, transparent 1px)",
              maskImage: "radial-gradient(ellipse at center, black 40%, transparent 85%)",
              WebkitMaskImage: "radial-gradient(ellipse at center, black 40%, transparent 85%)",
            }}
          />

          <div className="relative z-[1] mx-auto max-w-2xl px-6 py-14 text-center sm:px-8 lg:py-20">
            <span className="mb-4.5 inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3 py-[5px] text-xs font-semibold text-brand-text">
              <span className="size-1.5 rounded-full bg-brand" />
              Install
            </span>
            <h1 className="font-display text-[32px] font-bold leading-[1.16] tracking-tight text-ink-primary sm:text-[38px]">
              Get ClassPulse on your Android phone.
            </h1>
            <p className="mx-auto mt-4 max-w-[46ch] text-[15px] leading-relaxed text-ink-secondary sm:text-base">
              This page is the install path — open it on the phone you&apos;ll
              use for attendance, download the app, and sign in with the email
              your principal invited.
            </p>

            {/* Primary download card */}
            <div className="relative mx-auto mt-8 max-w-md rounded-2xl border border-line bg-surface p-6 shadow-card">
              <Button
                asChild
                size="lg"
                className="h-12 w-full gap-2 px-5.5 text-sm transition-transform hover:-translate-y-0.5 active:translate-y-0"
              >
                <Link href={APK_URL} prefetch={false}>
                  <DownloadIcon aria-hidden="true" className="size-4" />
                  Download the Android app (APK)
                </Link>
              </Button>
              <p className="tabular mt-3 text-center text-xs text-ink-muted">
                Internal preview build · updated {APK_UPDATED}
              </p>
              <p className="mt-2 text-center text-[11.5px] leading-relaxed text-ink-muted">
                Coming to Google Play — this page will switch to the store
                listing once it&apos;s live.
              </p>
            </div>
          </div>
        </section>

        {/* Numbered install steps */}
        <section aria-labelledby="steps-heading" className="mx-auto max-w-2xl px-6 py-14 sm:px-8">
          <h2
            id="steps-heading"
            className="text-center font-display text-[22px] font-bold tracking-tight text-ink-primary sm:text-2xl"
          >
            From download to sign-in
          </h2>
          <ol className="mt-8 flex flex-col gap-3.5">
            {STEPS.map((step) => (
              <li
                key={step.n}
                className="flex items-start gap-3.5 rounded-xl border border-line bg-surface p-4.5 shadow-card"
              >
                <span className="tabular mt-px grid size-7 shrink-0 place-items-center rounded-[9px] border border-brand/30 bg-brand-soft text-[12.5px] font-bold text-brand-text">
                  {step.n}
                </span>
                <span>
                  <span className="block text-[14px] font-semibold text-ink-primary">
                    {step.title}
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-secondary">
                    {step.sub}
                  </span>
                </span>
              </li>
            ))}
          </ol>

          <p className="mx-auto mt-8 max-w-[52ch] rounded-xl border border-line bg-subtle px-4 py-3 text-center text-[12.5px] leading-relaxed text-ink-secondary">
            Stuck, or using the Expo Go path instead? Your principal shares the
            development link during onboarding — or reply to your invitation
            email and we&apos;ll walk you through it.
          </p>
        </section>

        {/* Principal call-out */}
        <section className="mx-auto max-w-2xl px-6 pb-16 sm:px-8">
          <div className="rounded-2xl border border-line bg-surface px-6 py-6 text-center shadow-card">
            <h2 className="font-display text-[18px] font-semibold tracking-tight text-ink-primary">
              You&apos;re the principal?
            </h2>
            <p className="mx-auto mt-1.5 max-w-[46ch] text-[13.5px] leading-relaxed text-ink-secondary">
              Send this page to your teachers — it works in any phone browser
              and walks them through the install in a minute or two.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="h-10 gap-1.5 px-4.5 text-[13px]">
                <Link href="/login?mode=signup">
                  Create your school workspace
                  <ArrowRightIcon aria-hidden="true" className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
