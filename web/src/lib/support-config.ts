/** WhatsApp support channel (#49) — client-exposed env by design (a support
 *  number is public information; the wa.me deep-link needs it in the
 *  browser). Unset values render the honest email-only fallback: the
 *  response target is never published without the channel backing it (the
 *  #72 rule). Digits only — wa.me takes the E.164 number without "+". */
export function getSupportWhatsApp(): string | null {
  const digits = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP?.trim();
  if (!digits) return null;
  return /^\d{8,15}$/.test(digits) ? digits : null;
}

export function whatsappLink(digits: string, message: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
