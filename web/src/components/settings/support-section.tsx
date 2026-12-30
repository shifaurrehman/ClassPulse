"use client";

import { MessageCircleIcon } from "lucide-react";

import { SUPPORT_EMAIL, SUPPORT_RESPONSE_TARGET } from "@classpulse/shared";

import { Card } from "@/components/ui/card";
import { getSupportWhatsApp, whatsappLink } from "@/lib/support-config";

/** Settings → Support (#49): the channel a paying principal can be told
 *  about — WhatsApp deep-link + feedback email + the response expectation.
 *  Web + mobile parity (AD-25). While the operator number is unset the
 *  section stays honest: email only, no published response target. */
export function SupportSection() {
  const whatsapp = getSupportWhatsApp();

  return (
    <Card className="[--card-spacing:0px]">
      <div className="flex items-center gap-3 border-b border-line px-5.5 pt-4.5 pb-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] border border-line bg-subtle text-brand-text">
          <MessageCircleIcon aria-hidden="true" className="size-4.5" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-ink-primary">Support</h2>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            {whatsapp
              ? `WhatsApp replies ${SUPPORT_RESPONSE_TARGET}`
              : "Questions, receipts, and feedback"}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-5.5 py-5 text-[13.5px]">
        {whatsapp ? (
          <a
            href={whatsappLink(whatsapp, "Hello ClassPulse — I need help with")}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-lg border border-line bg-subtle px-3 py-2.5 font-medium text-ink-primary transition-colors hover:border-brand/30 hover:text-brand-text"
          >
            WhatsApp us
            <span aria-hidden="true" className="text-[12px] text-ink-muted">wa.me</span>
          </a>
        ) : (
          <p className="text-[12.5px] leading-relaxed text-ink-secondary">
            WhatsApp support is being set up — until it&rsquo;s live, email us and we&rsquo;ll
            reply as soon as we can.
          </p>
        )}
        <a
          href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("ClassPulse support")}`}
          className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-line px-3 py-2.5 transition-colors hover:border-brand/30"
        >
          <span className="min-w-0 truncate font-medium text-ink-primary">{SUPPORT_EMAIL}</span>
          <span aria-hidden="true" className="shrink-0 text-[12px] text-ink-muted">email</span>
        </a>
      </div>
    </Card>
  );
}
