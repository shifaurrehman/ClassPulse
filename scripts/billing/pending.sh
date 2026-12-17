#!/usr/bin/env bash
# Operator billing report (AD-24): pending invoices with days-to-block, plus
# currently-blocked schools. Local stack by default; DB_URL override targets
# cloud (same convention as the ip* suites and record-payment.sh).
set -euo pipefail

DB="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"

echo "== Pending invoices =="
# The reference column is what the school sees on their invoice card
# (issue #53): match incoming bank-transfer narrations against it before
# running record-payment.sh.
psql "$DB" -P pager=off -c "
select
  i.due_date,
  greatest((i.due_date - current_date), 0) as days_to_block,
  s.name as school,
  upper('CP-' || left(i.school_id::text, 8) || '-' || left(i.id::text, 8)) as reference,
  i.seats,
  i.billing_cycle,
  i.amount as pkr,
  i.period_start || ' → ' || i.period_end as period
from public.school_invoices i
join public.schools s on s.id = i.school_id
where i.status = 'pending'
order by i.due_date;
"

echo "== Blocked schools (submissions gated; data intact) =="
psql "$DB" -P pager=off -c "
select
  s.name as school,
  sub.status,
  coalesce('trial ended ' || sub.trial_ends_at::date, 'period ended ' || sub.period_end) as since
from public.school_subscriptions sub
join public.schools s on s.id = sub.school_id
where public.school_is_blocked(s.id)
order by s.name;
"

echo "== Trialing schools =="
psql "$DB" -P pager=off -c "
select
  s.name as school,
  sub.trial_ends_at::date as trial_ends,
  greatest((sub.trial_ends_at::date - current_date), 0) as days_left
from public.school_subscriptions sub
join public.schools s on s.id = sub.school_id
where sub.status = 'trialing'
order by sub.trial_ends_at;
"

echo "Record payments with: scripts/billing/record-payment.sh <invoice-id> <bank_transfer|cash|other> [note]"
