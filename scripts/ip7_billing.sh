#!/usr/bin/env bash
# AD-24 / F20 billing ladder verification:
#   trial auto-creation → plan selection + invoice math → grace ladder →
#   blocked submissions (reads stay open) → payment unblocks → lazy rollover.
# Date rewinds are harness-only adjustments on rows created through real flows.
set -uo pipefail

DB="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
API="http://127.0.0.1:54321"
# Publishable key: derived from the running local stack (no key literals in
# the repo — gitleaks). When targeting cloud via API_URL/DB_URL overrides,
# pass ANON explicitly.
if [ -z "${ANON:-}" ]; then
  if [ -n "${API_URL:-}" ]; then
    echo "ANON is required when API_URL targets another stack" >&2
    exit 2
  fi
  ANON=$(supabase status -o env 2>/dev/null | grep -E '^ANON_KEY=' | cut -d= -f2-)
fi

TS=$(date +%s)
P_EMAIL="bill-p-$TS@test.dev"
T_EMAIL="bill-t-$TS@test.dev"
PASS=0; FAIL=0
ok()  { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad() { echo "  FAIL: $1"; [ -n "${2:-}" ] && echo "$2" | sed 's/^/        /'; FAIL=$((FAIL+1)); }

signup() {
  curl -s -X POST "$API/auth/v1/signup" -H "apikey: $ANON" -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"test-password-$TS\",\"data\":{\"display_name\":\"$2\"}}" \
    | sed -n 's/.*"id":"\([0-9a-f-]*\)".*/\1/p' | head -1
}
run_as() {
  psql "$DB" -A -t <<EOF | grep -v -E '^(SET|BEGIN|ROLLBACK)$|^(INSERT|UPDATE|DELETE) [0-9]'
set role authenticated;
set request.jwt.claims = '{"sub":"$1","role":"authenticated"}';
$2
EOF
}
expect_error() { # label, user, sql, code
  local out
  out=$(run_as "$2" "$3" 2>&1)
  if echo "$out" | grep -q "classpulse.$4"; then ok "$1 → $4"; else bad "$1 (wanted $4)" "$out"; fi
}
state() { # school_id → "state|days"
  run_as "$P_ID" "select state || '|' || coalesce(days_remaining::text,'-') from public.school_billing_status('$1');" | head -1
}

echo "== setup (real flows) =="
P_ID=$(signup "$P_EMAIL" "Bill Principal")
T_ID=$(signup "$T_EMAIL" "Bill Teacher")
SCHOOL=$(run_as "$P_ID" "select (public.create_school('Billing Valley','Asia/Karachi')).id;" | tr -d '[:space:]')
YEAR=$(run_as "$P_ID" "select id from public.academic_years where school_id='$SCHOOL' and is_current;" | tr -d '[:space:]')
CLASS=$(run_as "$P_ID" "insert into public.classes (school_id, academic_year_id, name) values ('$SCHOOL','$YEAR','Grade 1') returning id;" | tr -d '[:space:]')
STU=$(run_as "$P_ID" "insert into public.students (school_id, full_name) values ('$SCHOOL','Ayesha') returning id;" | tr -d '[:space:]')
run_as "$P_ID" "insert into public.class_students (school_id, class_id, student_id, academic_year_id) values ('$SCHOOL','$CLASS','$STU','$YEAR');" >/dev/null
# teacher accepted + assigned (full F08/F09 flow, cribbed from ip2)
INV=$(run_as "$P_ID" "select r.invitation_id, r.token from public.create_school_invitation('$SCHOOL','$T_EMAIL') r;")
TOKEN=$(echo "$INV" | awk -F'|' '{print $2}')
run_as "$T_ID" "select public.accept_school_invitation('$TOKEN');" >/dev/null 2>&1
TMEM=$(run_as "$T_ID" "select id from public.school_memberships where school_id='$SCHOOL' and profile_id='$T_ID';" | tr -d '[:space:]')
run_as "$P_ID" "select public.assign_teacher_to_class('$CLASS','$TMEM');" >/dev/null
TODAY=$(run_as "$P_ID" "select ((now() at time zone 'Asia/Karachi')::date)::text;" | tr -d '[:space:]')
ok "school + class + roster + assigned teacher ready"

echo
echo "== trial =="
TRIAL=$(psql "$DB" -Atc "select status || '|' || (trial_ends_at::date - current_date) from public.school_subscriptions where school_id='$SCHOOL';")
echo "$TRIAL" | grep -q "trialing|30" && ok "trial auto-created with create_school (30 days)" || bad "trial row" "$TRIAL"
S=$(state "$SCHOOL"); echo "$S" | grep -q "^trialing|30$" && ok "status RPC: trialing, 30 days remaining" || bad "trialing status" "$S"

echo
echo "== plan selection + invoice math =="
expect_error "teacher cannot select plan" "$T_ID" \
  "select public.select_school_plan('$SCHOOL',75,'monthly');" "forbidden"
expect_error "invalid seats" "$P_ID" \
  "select public.select_school_plan('$SCHOOL',0,'monthly');" "invalid_plan"
expect_error "invalid cycle" "$P_ID" \
  "select public.select_school_plan('$SCHOOL',75,'quarterly');" "invalid_plan"

run_as "$P_ID" "select public.select_school_plan('$SCHOOL',250,'monthly');" >/dev/null
AMT=$(psql "$DB" -Atc "select amount::int from public.school_invoices where school_id='$SCHOOL' order by created_at desc limit 1;")
[ "$AMT" = "2500" ] && ok "Growth monthly invoice = 2,500" || bad "growth amount" "$AMT"
S=$(state "$SCHOOL"); echo "$S" | grep -q "^past_due|10$" && ok "pending invoice → past_due with 10-day grace countdown" || bad "past_due status" "$S"

run_as "$P_ID" "select public.select_school_plan('$SCHOOL',75,'monthly');" >/dev/null
AMT=$(psql "$DB" -Atc "select amount::int from public.school_invoices where school_id='$SCHOOL' order by created_at desc limit 1;")
[ "$AMT" = "750" ] && ok "same-day re-selection updates the pending invoice (Starter 750)" || bad "re-select amount" "$AMT"

run_as "$P_ID" "select public.select_school_plan('$SCHOOL',250,'annual');" >/dev/null
AMT=$(psql "$DB" -Atc "select amount::int from public.school_invoices where school_id='$SCHOOL' order by created_at desc limit 1;")
[ "$AMT" = "25000" ] && ok "Growth annual invoice = 25,000 (2 months free)" || bad "annual amount" "$AMT"
run_as "$P_ID" "select public.select_school_plan('$SCHOOL',120,'monthly');" >/dev/null
AMT=$(psql "$DB" -Atc "select amount::int from public.school_invoices where school_id='$SCHOOL' order by created_at desc limit 1;")
[ "$AMT" = "1200" ] && ok "custom 120 students = 1,200" || bad "custom amount" "$AMT"

echo
echo "== payment unblocks; reads never blocked =="
# operator-side payment (harness plays the operator)
psql "$DB" -q -c "update public.school_invoices set status='paid', paid_at=now(), paid_amount=amount, payment_method='bank_transfer' where school_id='$SCHOOL' and status='pending';"
S=$(state "$SCHOOL"); echo "$S" | grep -q "^active|" && ok "payment → active" || bad "active status" "$S"
SUB=$(run_as "$T_ID" "select present from public.submit_attendance('$CLASS','$TODAY','[{\"student_id\":\"$STU\",\"status\":\"present\"}]'::jsonb);" 2>&1)
echo "$SUB" | grep -qE "^\s*1\s*$|1$" && ok "student attendance submits while active" || bad "submit while active" "$SUB"

echo
echo "== blocked: submissions only =="
# rewind: pending invoice past its due date
psql "$DB" -q -c "update public.school_invoices set status='pending', paid_at=null, paid_amount=null, payment_method=null, due_date=current_date - 1 where school_id='$SCHOOL';"
BLOCKED=$(psql "$DB" -Atc "select public.school_is_blocked('$SCHOOL');")
[ "$BLOCKED" = "t" ] && ok "school_is_blocked = true past due date" || bad "is_blocked" "$BLOCKED"
S=$(state "$SCHOOL"); echo "$S" | grep -q "^blocked|0$" && ok "status RPC: blocked" || bad "blocked status" "$S"
expect_error "submit_attendance blocked" "$T_ID" \
  "select public.submit_attendance('$CLASS','$TODAY','[{\"student_id\":\"$STU\",\"status\":\"present\"}]'::jsonb);" "school_blocked"
expect_error "submit_teacher_attendance blocked" "$P_ID" \
  "select public.submit_teacher_attendance('$SCHOOL','[]'::jsonb);" "school_blocked"
READS=$(run_as "$T_ID" "select count(*) from public.classes where school_id='$SCHOOL';" | tr -d '[:space:]')
[ "$READS" = "1" ] && ok "reads still work while blocked (history preserved)" || bad "reads while blocked" "$READS"
PLAN_OK=$(run_as "$P_ID" "select (public.select_school_plan('$SCHOOL',75,'monthly')).status;" | tr -d '[:space:]')
[ "$PLAN_OK" = "active" ] && ok "plan selection still possible while blocked (self-serve recovery)" || bad "plan while blocked" "$PLAN_OK"

echo
echo "== trial expiry ladder =="
S2=$(run_as "$P_ID" "select (public.create_school('Trial Ladder','Asia/Karachi')).id;" | tr -d '[:space:]')
psql "$DB" -q -c "update public.school_subscriptions set trial_ends_at = now() - interval '2 days' where school_id='$S2';"
S=$(state "$S2"); echo "$S" | grep -q "^trial_grace|8$" && ok "trial end +2d → trial_grace, 8 days to block" || bad "trial_grace" "$S"
psql "$DB" -q -c "update public.school_subscriptions set trial_ends_at = now() - interval '40 days' where school_id='$S2';"
S=$(state "$S2"); echo "$S" | grep -q "^blocked|0$" && ok "trial long expired → blocked" || bad "trial blocked" "$S"
run_as "$P_ID" "select public.select_school_plan('$S2',75,'monthly');" >/dev/null
S=$(state "$S2"); echo "$S" | grep -q "^past_due|10$" && ok "selecting a plan exits the trial ladder into paid grace" || bad "post-trial plan" "$S"

echo
echo "== lazy rollover =="
# pay the current period, then move the whole period into the past (harness)
psql "$DB" -q -c "update public.school_invoices set status='paid', paid_at=now(), paid_amount=amount where school_id='$SCHOOL' and status='pending';"
psql "$DB" -q -c "update public.school_subscriptions set period_start=current_date - 31, period_end=current_date - 1 where school_id='$SCHOOL';"
psql "$DB" -q -c "update public.school_invoices set period_start=current_date - 31, period_end=current_date - 1 where id=(select id from public.school_invoices where school_id='$SCHOOL' and status='paid' order by period_start desc limit 1);"
run_as "$P_ID" "select state from public.school_billing_status('$SCHOOL');" >/dev/null
NEW_PERIODS=$(psql "$DB" -Atc "select count(*) from public.school_invoices where school_id='$SCHOOL' and period_start=current_date;")
[ "$NEW_PERIODS" = "1" ] && ok "status call rolls the paid period forward and issues the next invoice" || bad "rollover invoice" "$NEW_PERIODS"
S=$(state "$SCHOOL"); echo "$S" | grep -q "^past_due|10$" && ok "new period is pending with a fresh 10-day grace" || bad "post-rollover status" "$S"

echo
echo "================================"
echo "PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ] && echo "ALL GREEN" || echo "FAILURES PRESENT"
exit $FAIL
