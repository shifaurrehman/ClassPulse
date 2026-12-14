#!/usr/bin/env bash
# Operator-side payment recording (AD-24). There is deliberately no admin
# role in the product (D13), so confirming money received is an operator
# action against the database — principals can never mark invoices paid.
#
# Usage:
#   scripts/billing/record-payment.sh <invoice-id> [bank_transfer|cash|other] [note]
#
# Targets the LOCAL stack by default; point at cloud with DB_URL
# (same override convention as the ip* suites):
#   DB_URL="postgresql://postgres.<ref>:<pw>@...pooler.supabase.com:5432/postgres" \
#     scripts/billing/record-payment.sh <invoice-id> bank_transfer "Dec EFT"
set -euo pipefail

DB="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"

if [ $# -lt 1 ]; then
  echo "usage: $0 <invoice-id> [bank_transfer|cash|other] [note]" >&2
  exit 2
fi

INVOICE_ID="$1"
METHOD="${2:-bank_transfer}"
NOTE="${3:-}"

case "$METHOD" in
  bank_transfer|cash|other) ;;
  *) echo "invalid method: $METHOD (bank_transfer|cash|other)" >&2; exit 2 ;;
esac

# Guard: the invoice must exist and be pending.
CURRENT=$(psql "$DB" -Atc "select status || '|' || amount from public.school_invoices where id='$INVOICE_ID';")
if [ -z "$CURRENT" ]; then
  echo "invoice not found: $INVOICE_ID" >&2
  exit 1
fi
if [ "${CURRENT%%|*}" != "pending" ]; then
  echo "invoice is ${CURRENT%%|*}, not pending — refusing to overwrite" >&2
  exit 1
fi

psql "$DB" -q <<SQL
update public.school_invoices
set status = 'paid',
    paid_at = now(),
    paid_amount = amount,
    payment_method = '$METHOD',
    note = coalesce(nullif('${NOTE:-}', ''), note)
where id = '$INVOICE_ID' and status = 'pending';
SQL

echo "recorded: invoice $INVOICE_ID paid via $METHOD (${CURRENT#*|} PKR)"
echo "the School unblocks on its next billing-status read (banner/settings/submission)"
