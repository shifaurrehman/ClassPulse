import Link from "next/link";
import { FlaskConicalIcon } from "lucide-react";

import { SIGNUP_HREF, SiteFooter, SiteNav } from "@/components/landing/site-chrome";
import { DemoNav } from "@/components/demo/demo-nav";

/** Public read-only demo layout (issue #51, AD-27): the marketing chrome
 *  plus a persistent Sample banner. Every page under /demo renders static
 *  snapshot data — there is nothing to write to, by construction. */

export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <SiteNav />
      <div className="border-b border-line bg-pulse-soft">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 py-2.5 sm:px-8">
          <span className="flex items-center gap-2 text-[12.5px] font-semibold text-pulse-text">
            <FlaskConicalIcon aria-hidden="true" className="size-3.5" />
            Sample school — read-only demo, no signup needed
          </span>
          <Link
            href={SIGNUP_HREF}
            className="text-[12.5px] font-semibold text-brand-text transition-colors hover:underline"
          >
            Create your own school
          </Link>
        </div>
      </div>
      <DemoNav />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 sm:px-8">{children}</main>
      <SiteFooter />
    </div>
  );
}
