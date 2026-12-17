import type { PaymentDetails } from "@classpulse/shared";

/** Operator bank details for manual collection (issue #53) — client-exposed
 *  env by design (no secret; banks are public information). Unset values
 *  render the onboarding-contact fallback in the billing card. Web reads
 *  NEXT_PUBLIC_*; the mobile app mirrors this with EXPO_PUBLIC_*. */
export function getPaymentDetails(): PaymentDetails | null {
  const bank = process.env.NEXT_PUBLIC_PAYMENT_BANK_NAME?.trim();
  const title = process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_TITLE?.trim();
  const account = process.env.NEXT_PUBLIC_PAYMENT_ACCOUNT_NUMBER?.trim();
  if (!bank || !title || !account) return null;
  return { bank, title, account };
}
