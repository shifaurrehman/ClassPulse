import type { PaymentDetails } from "@classpulse/shared";

/** Operator bank details for manual collection (issue #53) — client-exposed
 *  env by design (no secret; banks are public information). Unset values
 *  render the onboarding-contact fallback in the billing card. Mobile reads
 *  EXPO_PUBLIC_*; the web app mirrors this with NEXT_PUBLIC_*. */
export function getPaymentDetails(): PaymentDetails | null {
  const bank = process.env.EXPO_PUBLIC_PAYMENT_BANK_NAME?.trim();
  const title = process.env.EXPO_PUBLIC_PAYMENT_ACCOUNT_TITLE?.trim();
  const account = process.env.EXPO_PUBLIC_PAYMENT_ACCOUNT_NUMBER?.trim();
  if (!bank || !title || !account) return null;
  return { bank, title, account };
}
