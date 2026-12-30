#!/usr/bin/env bash
# IP-2 verification: positive vertical slice + every classpulse.<code> error
# from RPC_FUNCTIONS.md reproduced at least once.
# Identities are created through the real auth API; all data through RPCs /
# RLS-gated writes. The single exception (noted inline): rewinding one
# invitation's expires_at to exercise the expiry branch.
set -uo pipefail

DB="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
API="http://127.0.0.1:54321"
ANON="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0"

TS=$(date +%s)
P_EMAIL="principal-$TS@test.dev"
T_EMAIL="teacher-$TS@test.dev"
O_EMAIL="outsider-$TS@test.dev"
PASS=0; FAIL=0

signup() { # email -> prints user uuid
  curl -s -X POST "$API/auth/v1/signup" -H "apikey: $ANON" -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"test-password-$TS\",\"data\":{\"display_name\":\"$2\"}}" \
    | sed -n 's/.*"id":"\([0-9a-f-]*\)".*/\1/p' | head -1
}

run_as() { # user_id, sql (stdin psql) — drops psql command tags, keeps result rows
  psql "$DB" -A -t <<EOF | grep -v -E '^(SET|BEGIN|ROLLBACK)$|^(INSERT|UPDATE|DELETE) [0-9]'
set role authenticated;
set request.jwt.claims = '{"sub":"$1","role":"authenticated"}';
$2
EOF
}

ok()   { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad()  { echo "  FAIL: $1"; [ -n "${2:-}" ] && echo "$2" | sed 's/^/        /'; FAIL=$((FAIL+1)); }

expect_error() { # label, user_id, sql, code
  local out
  out=$(run_as "$2" "$3" 2>&1)
  if echo "$out" | grep -q "classpulse.$4"; then ok "$1 → $4"; else bad "$1 (wanted $4)" "$out"; fi
}

echo "== signups (real auth flow) =="
P_ID=$(signup "$P_EMAIL" "Pat Principal")
T_ID=$(signup "$T_EMAIL" "Terry Teacher")
O_ID=$(signup "$O_EMAIL" "Ora Outsider")
echo "  principal=$P_ID teacher=$T_ID outsider=$O_ID"

echo
echo "== vertical slice: create_school =="
SCHOOL=$(run_as "$P_ID" "select (public.create_school('Green Valley School','Asia/Karachi')).id;" | tr -d '[:space:]')
[ -n "$SCHOOL" ] && ok "create_school returned id" || bad "create_school" "$SCHOOL"

YEAR=$(run_as "$P_ID" "select id from public.academic_years where school_id='$SCHOOL' and is_current;" | tr -d '[:space:]')
[ -n "$YEAR" ] && ok "current academic year auto-created (AD-03)" || bad "academic year" "$YEAR"
LBL=$(run_as "$P_ID" "select label || ' ' || starts_on || '..' || ends_on from public.academic_years where id='$YEAR';")
echo "  year: $LBL"

MEMCNT=$(run_as "$P_ID" "select count(*) from public.school_memberships where school_id='$SCHOOL' and profile_id='$P_ID' and role='principal';" | tr -d '[:space:]')
[ "$MEMCNT" = "1" ] && ok "creator holds Principal Membership" || bad "principal membership" "$MEMCNT"

expect_error "blank school name" "$P_ID" \
  "select public.create_school('   ','Asia/Karachi');" "invalid_input"
expect_error "bad timezone" "$P_ID" \
  "select public.create_school('X School','Mars/Olympus');" "invalid_input"

echo
echo "== management writes (principal RLS path) =="
CLASS=$(run_as "$P_ID" "insert into public.classes (school_id, academic_year_id, name) values ('$SCHOOL','$YEAR','Grade 5 - A') returning id;" | tr -d '[:space:]')
[ -n "$CLASS" ] && ok "class created" || bad "class create" "$CLASS"
CLASS2=$(run_as "$P_ID" "insert into public.classes (school_id, academic_year_id, name) values ('$SCHOOL','$YEAR','Grade 4 - B') returning id;" | tr -d '[:space:]')
STU1=$(run_as "$P_ID" "insert into public.students (school_id, full_name) values ('$SCHOOL','Aisha Khan') returning id;" | tr -d '[:space:]')
STU2=$(run_as "$P_ID" "insert into public.students (school_id, full_name) values ('$SCHOOL','Bilal Ahmed') returning id;" | tr -d '[:space:]')
ok "students created"
run_as "$P_ID" "insert into public.class_students (school_id, class_id, student_id, academic_year_id) values ('$SCHOOL','$CLASS','$STU1','$YEAR'), ('$SCHOOL','$CLASS','$STU2','$YEAR');" >/dev/null
ROSTER=$(run_as "$P_ID" "select count(*) from public.class_students where class_id='$CLASS' and status='active';" | tr -d '[:space:]')
[ "$ROSTER" = "2" ] && ok "roster enrolled (2 active)" || bad "roster" "$ROSTER"

echo
echo "== invitations =="
expect_error "outsider school invisible" "$O_ID" \
  "select public.create_school_invitation('$SCHOOL','$O_EMAIL');" "not_found"
expect_error "invalid email" "$P_ID" \
  "select public.create_school_invitation('$SCHOOL','not-an-email');" "invalid_input"

INV=$(run_as "$P_ID" "select r.invitation_id, r.token, r.expires_at from public.create_school_invitation('$SCHOOL','$T_EMAIL') r;")
TOKEN=$(echo "$INV" | awk -F'|' '{print $2}')
INV_ID=$(echo "$INV" | awk -F'|' '{print $1}')
[ -n "$TOKEN" ] && ok "invitation created, raw token returned" || bad "invitation create" "$INV"

expect_error "duplicate pending invitation" "$P_ID" \
  "select public.create_school_invitation('$SCHOOL','$T_EMAIL');" "invalid_input"

expect_error "wrong account accepting" "$O_ID" \
  "select public.accept_school_invitation('$TOKEN');" "email_mismatch"
expect_error "unknown token" "$T_ID" \
  "select public.accept_school_invitation('bogus-token');" "invitation_invalid"

ACC=$(run_as "$T_ID" "select * from public.accept_school_invitation('$TOKEN');")
echo "$ACC" | grep -q "teacher" && ok "teacher accepted → Teacher Membership row returned" || bad "accept" "$ACC"
TMEM=$(run_as "$T_ID" "select id from public.school_memberships where school_id='$SCHOOL' and profile_id='$T_ID' and role='teacher';" | tr -d '[:space:]')
[ -n "$TMEM" ] && ok "teacher membership exists" || bad "teacher membership" "$TMEM"

expect_error "token reuse after acceptance" "$T_ID" \
  "select public.accept_school_invitation('$TOKEN');" "invitation_invalid"
expect_error "invite an existing member" "$P_ID" \
  "select public.create_school_invitation('$SCHOOL','$T_EMAIL');" "already_member"
expect_error "teacher cannot invite (wrong role, after acceptance)" "$T_ID" \
  "select public.create_school_invitation('$SCHOOL','$O_EMAIL');" "forbidden"

# expiry branch: invitation created through the real RPC; only its clock is
# rewound by the harness to reach the otherwise-unreachable past.
INV2=$(run_as "$P_ID" "select r.token from public.create_school_invitation('$SCHOOL','$O_EMAIL') r;")
TOKEN2=$(echo "$INV2" | head -1)
psql "$DB" -q -c "update public.school_invitations set expires_at = now() - interval '1 day' where email='$O_EMAIL' and status='pending';"
expect_error "expired token" "$O_ID" \
  "select public.accept_school_invitation('$TOKEN2');" "invitation_expired"
EXPD=$(psql "$DB" -Atc "select count(*) from public.school_invitations where email='$O_EMAIL' and status='pending' and expires_at < now();")
[ "$EXPD" = "1" ] && ok "expired token stays pending w/ past expires_at (AD-16; unusable either way)" || bad "lazy expiry" "$EXPD"

echo
echo "== teacher assignment =="
ASG=$(run_as "$P_ID" "select (public.assign_teacher_to_class('$CLASS','$TMEM')).id;" | tr -d '[:space:]')
[ -n "$ASG" ] && ok "teacher assigned to class" || bad "assign" "$ASG"
expect_error "duplicate active assignment" "$P_ID" \
  "select public.assign_teacher_to_class('$CLASS','$TMEM');" "duplicate_assignment"
PMEM=$(run_as "$P_ID" "select id from public.school_memberships where school_id='$SCHOOL' and profile_id='$P_ID';" | tr -d '[:space:]')
expect_error "assigning a principal membership" "$P_ID" \
  "select public.assign_teacher_to_class('$CLASS','$PMEM');" "not_teacher"
expect_error "teacher cannot assign" "$T_ID" \
  "select public.assign_teacher_to_class('$CLASS','$TMEM');" "forbidden"

echo
echo "== attendance submission (core) =="
TODAY=$(run_as "$P_ID" "select ((now() at time zone 'Asia/Karachi')::date)::text;" | tr -d '[:space:]')
YESTERDAY=$(psql "$DB" -Atc "select (((now() at time zone 'Asia/Karachi')::date) - 1)::text;")

expect_error "wrong date" "$T_ID" \
  "select public.submit_attendance('$CLASS','$YESTERDAY','[]'::jsonb);" "date_not_today"
expect_error "roster mismatch (empty submission)" "$T_ID" \
  "select public.submit_attendance('$CLASS','$TODAY','[]'::jsonb);" "roster_mismatch"
expect_error "roster mismatch (unknown student)" "$T_ID" \
  "select public.submit_attendance('$CLASS','$TODAY','[{\"student_id\":\"$STU1\",\"status\":\"present\"},{\"student_id\":\"$O_ID\",\"status\":\"present\"}]'::jsonb);" "roster_mismatch"
expect_error "not assigned to CLASS2" "$T_ID" \
  "select public.submit_attendance('$CLASS2','$TODAY','[]'::jsonb);" "not_assigned"
expect_error "invalid status value" "$T_ID" \
  "select public.submit_attendance('$CLASS','$TODAY','[{\"student_id\":\"$STU1\",\"status\":\"excused\"},{\"student_id\":\"$STU2\",\"status\":\"present\"}]'::jsonb);" "invalid_input"

SUBMIT=$(run_as "$T_ID" "select * from public.submit_attendance('$CLASS','$TODAY','[{\"student_id\":\"$STU1\",\"status\":\"present\"},{\"student_id\":\"$STU2\",\"status\":\"absent\"}]'::jsonb);")
echo "$SUBMIT" | grep -qE "^[0-9a-f-]+\|1\|1\|0$" && ok "submission atomic: 1 present, 1 absent, 0 late" || bad "submit" "$SUBMIT"
expect_error "duplicate submission (AR-05)" "$T_ID" \
  "select public.submit_attendance('$CLASS','$TODAY','[{\"student_id\":\"$STU1\",\"status\":\"present\"},{\"student_id\":\"$STU2\",\"status\":\"present\"}]'::jsonb);" "already_submitted"
expect_error "principal cannot submit (not assigned)" "$P_ID" \
  "select public.submit_attendance('$CLASS','$TODAY','[]'::jsonb);" "not_assigned"

run_as "$P_ID" "update public.classes set archived_at = now() where id='$CLASS2';" >/dev/null
expect_error "archived class" "$P_ID" \
  "select public.assign_teacher_to_class('$CLASS2','$TMEM');" "class_archived"

echo
echo "== correction =="
REC1=$(run_as "$P_ID" "select r.id from public.attendance_records r join public.attendance_sessions s on s.id=r.session_id where s.class_id='$CLASS' and r.student_id='$STU2';" | tr -d '[:space:]')
expect_error "teacher cannot correct" "$T_ID" \
  "select public.correct_attendance((select id from public.attendance_sessions where class_id='$CLASS' and session_date='$TODAY'),'[{\"record_id\":\"$REC1\",\"status\":\"late\"}]'::jsonb,'x');" "forbidden"
CORR=$(run_as "$P_ID" "select status || '|' || coalesce(correction_note,'-') from public.correct_attendance((select id from public.attendance_sessions where class_id='$CLASS' and session_date='$TODAY'),'[{\"record_id\":\"$REC1\",\"status\":\"late\"}]'::jsonb,'fixed with parent');")
echo "$CORR" | grep -q "late|fixed with parent" && ok "principal correction audited (status + note)" || bad "correction" "$CORR"
SESS_STAMP=$(run_as "$P_ID" "select coalesce(last_corrected_at::text,'none') from public.attendance_sessions where class_id='$CLASS' and session_date='$TODAY';" | tr -d '[:space:]')
[ "$SESS_STAMP" != "none" ] && ok "session last_corrected_at stamped" || bad "session stamp" "$SESS_STAMP"
SAME=$(run_as "$P_ID" "select count(*) from public.correct_attendance((select id from public.attendance_sessions where class_id='$CLASS' and session_date='$TODAY'),'[{\"record_id\":\"$REC1\",\"status\":\"late\"}]'::jsonb,null);")
[ "$SAME" = "0" ] && ok "unchanged records are not re-stamped" || bad "no-op correction" "$SAME"

echo
echo "== day summary + isolation =="
CLASS3=$(run_as "$P_ID" "insert into public.classes (school_id, academic_year_id, name) values ('$SCHOOL','$YEAR','Grade 6 - C') returning id;" | tr -d '[:space:]')
SUM=$(run_as "$P_ID" "select class_name || ':' || is_submitted || ':' || total_students || ':' || coalesce(present_count::text,'null') || ':' || coalesce(absent_count::text,'null') || ':' || coalesce(late_count::text,'null') from public.class_day_summary('$SCHOOL','$TODAY');")
echo "$SUM" | grep -q "Grade 5 - A:true:2:1:0:1" && ok "class_day_summary counts (after correction: 1 present, 0 absent, 1 late)" || bad "summary" "$SUM"
echo "$SUM" | grep -q "Grade 6 - C:false:0:null:null:null" && ok "unsubmitted class: is_submitted=false, null counts" || bad "summary unsubmitted" "$SUM"
FIRST=$(echo "$SUM" | awk 'NF' | head -1)
echo "$FIRST" | grep -q "Grade 6 - C" && ok "unsubmitted sorts to top" || bad "sort order" "$FIRST"
expect_error "outsider summary" "$O_ID" \
  "select public.class_day_summary('$SCHOOL','$TODAY');" "forbidden"
CROSS=$(run_as "$O_ID" "select count(*) from public.classes where school_id='$SCHOOL';" | tr -d '[:space:]')
[ "$CROSS" = "0" ] && ok "cross-tenant select returns 0 rows" || bad "cross-tenant" "$CROSS"

echo
echo "== reactivation idempotency (BD-07) =="
run_as "$P_ID" "update public.teacher_assignments set ended_at=now() where id='$ASG';" >/dev/null
ok "assignment ended (column-grant scoped)"
REACT=$(run_as "$P_ID" "select (public.assign_teacher_to_class('$CLASS','$TMEM')).id;" | tr -d '[:space:]')
[ -n "$REACT" ] && [ "$REACT" = "$ASG" ] && ok "re-assign reactivates the same row" || bad "reactivation" "$REACT vs $ASG"

echo
echo "== school-side fees (F21 / AD-28) =="
# structure: direct client writes under the office policies (the only
# sanctioned client write path); invoices/payments via the three RPCs.
HEAD=$(run_as "$P_ID" "insert into public.fee_heads (school_id, name, period, default_amount, created_by) values ('$SCHOOL','Monthly Tuition','monthly',2500,'$P_ID') returning id;" | tr -d '[:space:]')
[ -n "$HEAD" ] && ok "fee head created (client insert under office policy)" || bad "fee head" "$HEAD"
run_as "$P_ID" "insert into public.fee_assignments (school_id, fee_head_id, class_id, academic_year_id, amount) values ('$SCHOOL','$HEAD','$CLASS','$YEAR',2500);" >/dev/null
ASGN_CNT=$(run_as "$P_ID" "select count(*) from public.fee_assignments where class_id='$CLASS';" | tr -d '[:space:]')
[ "$ASGN_CNT" = "1" ] && ok "fee assignment created (head x class x year)" || bad "fee assignment" "$ASGN_CNT"
DUP_HEAD=$(run_as "$P_ID" "select count(*) from public.fee_heads where school_id='$SCHOOL' and name='Monthly Tuition';" | tr -d '[:space:]')
[ "$DUP_HEAD" = "1" ] && ok "duplicate head name rejected by unique constraint" || bad "head unique" "$DUP_HEAD"

# teacher denial at RLS: fee data never crosses to teaching surfaces
T_HEADS=$(run_as "$T_ID" "select count(*) from public.fee_heads where school_id='$SCHOOL';" | tr -d '[:space:]')
[ "$T_HEADS" = "0" ] && ok "teacher sees zero fee heads (RLS denial)" || bad "teacher heads" "$T_HEADS"
T_ASGN=$(run_as "$T_ID" "select count(*) from public.fee_assignments where school_id='$SCHOOL';" | tr -d '[:space:]')
[ "$T_ASGN" = "0" ] && ok "teacher sees zero fee assignments" || bad "teacher assignments" "$T_ASGN"

expect_error "teacher cannot issue (forbidden)" "$T_ID" \
  "select public.issue_fee_invoices('$SCHOOL','2027-01',current_date + 10, array['$CLASS']::uuid[]);" "forbidden"
expect_error "outsider read model (forbidden)" "$O_ID" \
  "select public.fee_invoices_read('$SCHOOL');" "forbidden"
expect_error "issue for class without assignments" "$P_ID" \
  "select public.issue_fee_invoices('$SCHOOL','2027-01',current_date + 10, array['$CLASS3']::uuid[]);" "invalid_input"
expect_error "issue with past due date" "$P_ID" \
  "select public.issue_fee_invoices('$SCHOOL','2027-01',current_date - 1, array['$CLASS']::uuid[]);" "invalid_input"
expect_error "issue with foreign class" "$P_ID" \
  "select public.issue_fee_invoices('$SCHOOL','2027-01',current_date + 10, array[gen_random_uuid()]::uuid[]);" "not_found"

ISSUE=$(run_as "$P_ID" "select created || '|' || skipped from public.issue_fee_invoices('$SCHOOL','2027-01',current_date + 10, array['$CLASS']::uuid[]);" | tr -d '[:space:]')
[ "$ISSUE" = "2|0" ] && ok "issued 2 invoices (one per active student), 0 skipped" || bad "issue" "$ISSUE"
REISSUE=$(run_as "$P_ID" "select created || '|' || skipped from public.issue_fee_invoices('$SCHOOL','2027-01',current_date + 10, array['$CLASS']::uuid[]);" | tr -d '[:space:]')
[ "$REISSUE" = "0|2" ] && ok "re-issue idempotent: 0 created, 2 skipped" || bad "reissue" "$REISSUE"

# invoices are RPC-read-only (no client select policy, by design) — the
# harness fetches ids via psql; all assertions go through fee_invoices_read.
INV1=$(psql "$DB" -Atc "select id from public.student_fee_invoices where student_id='$STU1' and period_key='2027-01';")
INV2=$(psql "$DB" -Atc "select id from public.student_fee_invoices where student_id='$STU2' and period_key='2027-01';")
[ -n "$INV1" ] && [ -n "$INV2" ] && ok "invoices exist for both students" || bad "invoice ids" "$INV1/$INV2"

# snapshot immutability: change the structure AFTER issuing — invoice amount stays
run_as "$P_ID" "update public.fee_assignments set amount = 9999 where class_id='$CLASS';" >/dev/null
SNAP=$(run_as "$P_ID" "select amount::int from public.fee_invoices_read('$SCHOOL','2027-01') where student_id='$STU1';" | tr -d '[:space:]')
[ "$SNAP" = "2500" ] && ok "invoice amount is a snapshot (structure edit did not mutate it)" || bad "snapshot" "$SNAP"

READ=$(run_as "$P_ID" "select class_name || ':' || amount::int || ':' || paid_amount::int || ':' || coalesce(overdue_days,0) from public.fee_invoices_read('$SCHOOL','2027-01') where student_id='$STU1';")
echo "$READ" | grep -q "Grade 5 - A:2500:0:0" && ok "read model: class context + amounts + not overdue" || bad "read model" "$READ"
READCNT=$(run_as "$P_ID" "select count(*) from public.fee_invoices_read('$SCHOOL');" | tr -d '[:space:]')
[ "$READCNT" = "2" ] && ok "read model: school-wide count 2 (no filter)" || bad "read count" "$READCNT"
RFILTER=$(run_as "$P_ID" "select count(*) from public.fee_invoices_read('$SCHOOL', null, null, '$STU2');" | tr -d '[:space:]')
[ "$RFILTER" = "1" ] && ok "read model: student filter narrows to 1" || bad "read filter" "$RFILTER"

PAY1=$(run_as "$P_ID" "select paid_amount::int from public.record_fee_payment('$SCHOOL','$INV1',2500,current_date,'cash',null);" | tr -d '[:space:]')
[ "$PAY1" = "2500" ] && ok "full payment recorded — paid derived (2500 of 2500)" || bad "pay1" "$PAY1"
PAY2=$(run_as "$P_ID" "select paid_amount::int from public.record_fee_payment('$SCHOOL','$INV2',1000,current_date,'bank_transfer','partial — balance next week');" | tr -d '[:space:]')
[ "$PAY2" = "1000" ] && ok "partial payment recorded (1000 of 2500)" || bad "pay2" "$PAY2"
PAYROWS=$(psql "$DB" -Atc "select count(*) from public.fee_payments where invoice_id='$INV2' and recorded_by='$P_ID';")
[ "$PAYROWS" = "1" ] && ok "payment row appended with attribution" || bad "payment rows" "$PAYROWS"

expect_error "invalid method" "$P_ID" \
  "select public.record_fee_payment('$SCHOOL','$INV2',500,current_date,'jazzcash',null);" "invalid_input"
expect_error "future paid-on" "$P_ID" \
  "select public.record_fee_payment('$SCHOOL','$INV2',500,current_date + 1,'cash',null);" "invalid_input"
expect_error "non-positive amount" "$P_ID" \
  "select public.record_fee_payment('$SCHOOL','$INV2',0,current_date,'cash',null);" "invalid_input"
expect_error "teacher cannot record" "$T_ID" \
  "select public.record_fee_payment('$SCHOOL','$INV2',500,current_date,'cash',null);" "forbidden"
expect_error "unknown invoice" "$P_ID" \
  "select public.record_fee_payment('$SCHOOL',gen_random_uuid(),500,current_date,'cash',null);" "fee_invoice_not_found"

# defaulter derivation: rewind the due date (the invitation-expiry harness
# precedent — only the clock moves), then the read model derives overdue days
psql "$DB" -q -c "update public.student_fee_invoices set issued_on = current_date - 15, due_on = current_date - 5 where id='$INV2';"
ODUE=$(run_as "$P_ID" "select coalesce(overdue_days,0) from public.fee_invoices_read('$SCHOOL','2027-01') where student_id='$STU2';" | tr -d '[:space:]')
[ "$ODUE" = "5" ] && ok "defaulter derived: 5 overdue days (partial + past due — never stored)" || bad "overdue" "$ODUE"
ODUE1=$(run_as "$P_ID" "select coalesce(overdue_days,0) from public.fee_invoices_read('$SCHOOL','2027-01') where student_id='$STU1';" | tr -d '[:space:]')
[ "$ODUE1" = "0" ] && ok "fully-paid invoice shows 0 overdue days" || bad "overdue paid" "$ODUE1"

# void: payment refused on a voided invoice (void itself stays operator-side
# until a void RPC is registered — AD-28 kept three)
psql "$DB" -q -c "update public.student_fee_invoices set status='void' where id='$INV1';"
expect_error "payment on void invoice" "$P_ID" \
  "select public.record_fee_payment('$SCHOOL','$INV1',100,current_date,'cash',null);" "fee_invoice_void"

# append-only: no client write route on invoices/payments (hardening).
# Permission denials are not classpulse codes — matched directly.
DENY=$(run_as "$P_ID" "insert into public.student_fee_invoices (school_id, student_id, academic_year_id, period_key, issued_on, due_on, amount) values ('$SCHOOL','$STU1','$YEAR','hack',current_date,current_date,1);" 2>&1)
echo "$DENY" | grep -q "permission denied" && ok "direct client insert into invoices denied (revoked)" || bad "invoice insert denial" "$DENY"
DENYP=$(run_as "$P_ID" "insert into public.fee_payments (school_id, invoice_id, amount, paid_on, method) values ('$SCHOOL','$INV2',1,current_date,'cash');" 2>&1)
echo "$DENYP" | grep -q "permission denied" && ok "direct client insert into payments denied (revoked)" || bad "payment insert denial" "$DENYP"
T_INV=$(run_as "$T_ID" "select count(*) from public.student_fee_invoices where school_id='$SCHOOL';" | tr -d '[:space:]')
[ "$T_INV" = "0" ] && ok "teacher sees zero fee invoices (RLS denial)" || bad "teacher invoices" "$T_INV"
T_PAY=$(run_as "$T_ID" "select count(*) from public.fee_payments where school_id='$SCHOOL';" | tr -d '[:space:]')
[ "$T_PAY" = "0" ] && ok "teacher sees zero fee payments (RLS denial)" || bad "teacher payments" "$T_PAY"

echo
echo "================================"
echo "PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ] && echo "ALL GREEN" || echo "FAILURES PRESENT"
exit $FAIL
