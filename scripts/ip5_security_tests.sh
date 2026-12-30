#!/usr/bin/env bash
# IP-5 security spot tests (TWO_DAY_EXECUTION_PLAN.md Day-2 block 6:00–7:30):
# "cross-tenant select, wrong-role RPC, token reuse, email_mismatch — scripted;
#  all red attempts stay red."
#
# Focus = the gaps left by ip1_smoke.sh (non-member reads) and ip2_rpc_tests.sh
# (single-school RPC error codes). This suite builds TWO real schools through
# the real flows, then verifies:
#   1. Cross-tenant reads between two populated schools (member of A vs School B)
#   2. Cross-tenant RPC abuse (principal/teacher of A acting on School B)
#   3. Direct table-write bypass attempts (RLS has no INSERT/UPDATE/DELETE path
#      where an RPC is the only legal route — e.g. memberships, attendance)
#   4. Role escalation via direct writes (self-promote to principal, etc.)
#   5. Token tampering
#   6. Positive controls: the policies that SHOULD allow, do (so denials above
#      are meaningful, not a broken stack)
#
# Local stack by default; point at cloud with env overrides:
#   DB_URL=... API_URL=... ANON=... ./scripts/ip5_security_tests.sh
set -uo pipefail

DB="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
API="${API_URL:-http://127.0.0.1:54321}"
ANON="${ANON:-eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0}"

TS=$(date +%s)
P1_EMAIL="sec-p1-$TS@test.dev"
T_EMAIL="sec-t-$TS@test.dev"
P2_EMAIL="sec-p2-$TS@test.dev"
PASS=0; FAIL=0

signup() { # email, display_name -> prints user uuid
  curl -s -X POST "$API/auth/v1/signup" -H "apikey: $ANON" -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"test-password-$TS\",\"data\":{\"display_name\":\"$2\"}}" \
    | sed -n 's/.*"id":"\([0-9a-f-]*\)".*/\1/p' | head -1
}

run_as() { # user_id, sql (stdin psql) — drops psql command tags, keeps result rows + errors
  psql "$DB" -A -t <<EOF 2>&1 | grep -v -E '^(SET|BEGIN|ROLLBACK)$|^(INSERT|UPDATE|DELETE) [0-9]'
set role authenticated;
set request.jwt.claims = '{"sub":"$1","role":"authenticated"}';
$2
EOF
}

ok()   { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad()  { echo "  FAIL: $1"; [ -n "${2:-}" ] && echo "$2" | sed 's/^/        /'; FAIL=$((FAIL+1)); }

expect_error() { # label, user_id, sql, code — must raise classpulse.<code>
  local out
  out=$(run_as "$2" "$3")
  if echo "$out" | grep -q "classpulse.$4"; then ok "$1 → $4"; else bad "$1 (wanted $4)" "$out"; fi
}

expect_deny() { # label, user_id, sql — must NOT take effect. Defense is layered:
  #   a) GRANT revoked ("permission denied for table") — RPC-only routes
  #   b) RLS error (42501 "row-level security policy")
  #   c) RLS USING filters the row → "UPDATE 0" / "DELETE 0" (silent, still a deny)
  local out
  out=$(psql "$DB" -A -t 2>&1 <<EOF
set role authenticated;
set request.jwt.claims = '{"sub":"$2","role":"authenticated"}';
$3
EOF
)
  if echo "$out" | grep -qiE "permission denied for table|row-level security"; then
    ok "$1 → denied"
  elif echo "$out" | grep -qE "^(UPDATE|DELETE) 0$"; then
    ok "$1 → 0 rows affected (row invisible to policy)"
  else
    bad "$1 (wanted denial)" "$out"
  fi
}

expect_zero() { # label, user_id, sql — must return exactly 0
  local out
  out=$(run_as "$2" "$3" | tr -d '[:space:]')
  if [ "$out" = "0" ]; then ok "$1 → 0 rows"; else bad "$1 (wanted 0)" "$out"; fi
}

echo "== signups (real auth flow) =="
P1_ID=$(signup "$P1_EMAIL" "Sec One Principal")
T_ID=$(signup "$T_EMAIL" "Sec Two Teacher")
P2_ID=$(signup "$P2_EMAIL" "Sec Three Rival")
echo "  p1=$P1_ID t=$T_ID p2=$P2_ID"

echo
echo "== two real schools via create_school RPC =="
SCHOOL=$(run_as "$P1_ID" "select (public.create_school('Secure High','Asia/Karachi')).id;" | tr -d '[:space:]')
RIVAL=$(run_as "$P2_ID" "select (public.create_school('Rival Academy','Asia/Karachi')).id;" | tr -d '[:space:]')
[ -n "$SCHOOL" ] && [ -n "$RIVAL" ] && ok "school A=$SCHOOL school B=$RIVAL" || bad "create_school" "$SCHOOL / $RIVAL"

YEAR=$(run_as "$P1_ID" "select id from public.academic_years where school_id='$SCHOOL' and is_current;" | tr -d '[:space:]')
RYEAR=$(run_as "$P2_ID" "select id from public.academic_years where school_id='$RIVAL' and is_current;" | tr -d '[:space:]')

CLASS=$(run_as "$P1_ID" "insert into public.classes (school_id, academic_year_id, name) values ('$SCHOOL','$YEAR','Grade 5 - A') returning id;" | tr -d '[:space:]')
STU1=$(run_as "$P1_ID" "insert into public.students (school_id, full_name) values ('$SCHOOL','Aisha Khan') returning id;" | tr -d '[:space:]')
STU2=$(run_as "$P1_ID" "insert into public.students (school_id, full_name) values ('$SCHOOL','Bilal Ahmed') returning id;" | tr -d '[:space:]')
run_as "$P1_ID" "insert into public.class_students (school_id, class_id, student_id, academic_year_id) values ('$SCHOOL','$CLASS','$STU1','$YEAR'), ('$SCHOOL','$CLASS','$STU2','$YEAR');" >/dev/null
RCLASS=$(run_as "$P2_ID" "insert into public.classes (school_id, academic_year_id, name) values ('$RIVAL','$RYEAR','Rival Class') returning id;" | tr -d '[:space:]')
[ -n "$CLASS" ] && [ -n "$RCLASS" ] && ok "classes in both schools" || bad "class setup" "$CLASS / $RCLASS"

echo
echo "== invitation: cross-email + tampering =="
INV=$(run_as "$P1_ID" "select r.invitation_id || '|' || r.token from public.create_school_invitation('$SCHOOL','$T_EMAIL') r;")
TOKEN=$(echo "$INV" | awk -F'|' '{print $2}')
[ -n "$TOKEN" ] && ok "invitation issued" || bad "invitation" "$INV"

expect_error "rival principal accepts teacher's token" "$P2_ID" \
  "select public.accept_school_invitation('$TOKEN');" "email_mismatch"
expect_error "tampered token (truncated)" "$T_ID" \
  "select public.accept_school_invitation('${TOKEN%????}');" "invitation_invalid"

ACC=$(run_as "$T_ID" "select public.accept_school_invitation('$TOKEN');")
echo "$ACC" | grep -q "teacher" && ok "rightful teacher accepts" || bad "accept" "$ACC"
TMEM=$(run_as "$T_ID" "select id from public.school_memberships where school_id='$SCHOOL' and profile_id='$T_ID' and role='teacher';" | tr -d '[:space:]')
run_as "$P1_ID" "select public.assign_teacher_to_class('$CLASS','$TMEM');" >/dev/null
ok "teacher assigned to class A"

TODAY=$(run_as "$P1_ID" "select ((now() at time zone 'Asia/Karachi')::date)::text;" | tr -d '[:space:]')
ROSTER_JSON='[{"student_id":"'$STU1'","status":"present"},{"student_id":"'$STU2'","status":"absent"}]'
run_as "$T_ID" "select public.submit_attendance('$CLASS','$TODAY','$ROSTER_JSON'::jsonb);" >/dev/null
ok "teacher submits attendance (positive control, creates attack surface)"
REC=$(run_as "$T_ID" "select r.id from public.attendance_records r join public.attendance_sessions s on s.id=r.session_id where s.class_id='$CLASS' limit 1;" | tr -d '[:space:]')
SESS=$(run_as "$T_ID" "select id from public.attendance_sessions where class_id='$CLASS' limit 1;" | tr -d '[:space:]')

echo
echo "== 1. cross-tenant reads: members of A vs School B =="
expect_zero "p1 sees Rival classes" "$P1_ID" \
  "select count(*) from public.classes where school_id='$RIVAL';"
expect_zero "p1 sees Rival students" "$P1_ID" \
  "select count(*) from public.students where school_id='$RIVAL';"
expect_zero "p1 sees Rival memberships" "$P1_ID" \
  "select count(*) from public.school_memberships where school_id='$RIVAL';"
expect_zero "p1 sees Rival invitations" "$P1_ID" \
  "select count(*) from public.school_invitations where school_id='$RIVAL';"
expect_zero "teacher sees Rival sessions" "$T_ID" \
  "select count(*) from public.attendance_sessions where school_id='$RIVAL';"
expect_zero "teacher sees Rival records" "$T_ID" \
  "select count(*) from public.attendance_records r join public.attendance_sessions s on s.id=r.session_id where s.school_id='$RIVAL';"

echo
echo "== 2. cross-tenant RPC abuse =="
expect_error "p1 invites into Rival school" "$P1_ID" \
  "select public.create_school_invitation('$RIVAL','x-$TS@test.dev');" "not_found"
expect_error "teacher submits attendance for Rival class" "$T_ID" \
  "select public.submit_attendance('$RCLASS','$TODAY','[]'::jsonb);" "not_assigned"
expect_error "p1 reads Rival day summary" "$P1_ID" \
  "select public.class_day_summary('$RIVAL','$TODAY');" "forbidden"
expect_error "p1 assigns teacher to Rival class" "$P1_ID" \
  "select public.assign_teacher_to_class('$RCLASS','$TMEM');" "forbidden"
expect_error "rival principal corrects School A session" "$P2_ID" \
  "select public.correct_attendance('$SESS','[]'::jsonb,null);" "forbidden"

echo
echo "== 3. direct table-write bypass (RPC-only routes must have no RLS path) =="
expect_deny "teacher fabricates attendance session" "$T_ID" \
  "insert into public.attendance_sessions (school_id, class_id, session_date, submitted_by) values ('$SCHOOL','$CLASS','$TODAY','$T_ID');"
expect_deny "teacher fabricates attendance record" "$T_ID" \
  "insert into public.attendance_records (session_id, student_id, status) values ('$SESS','$STU1','present');"
expect_deny "teacher edits attendance record (correction bypass)" "$T_ID" \
  "update public.attendance_records set status='late' where id='$REC';"
expect_deny "teacher self-assigns to class" "$T_ID" \
  "insert into public.teacher_assignments (school_id, class_id, membership_id) values ('$SCHOOL','$CLASS','$TMEM');"
expect_deny "teacher fabricates invitation row" "$T_ID" \
  "insert into public.school_invitations (school_id, email, token_hash, expires_at, created_by) values ('$SCHOOL','evil-$TS@test.dev','deadbeef', now() + interval '1 day', '$T_ID');"

echo
echo "== 4. role escalation via direct writes =="
expect_deny "teacher promotes self to principal of School B" "$T_ID" \
  "insert into public.school_memberships (school_id, profile_id, role) values ('$RIVAL','$T_ID','principal');"
expect_deny "principal escalates teacher to principal (UPDATE)" "$P1_ID" \
  "update public.school_memberships set role='principal' where id='$TMEM';"
expect_deny "teacher renames class (UPDATE)" "$T_ID" \
  "update public.classes set name='Hacked' where id='$CLASS';"
expect_deny "teacher archives rival class cross-tenant" "$T_ID" \
  "update public.classes set archived_at=now() where id='$RCLASS';"
expect_deny "teacher creates student" "$T_ID" \
  "insert into public.students (school_id, full_name) values ('$SCHOOL','Ghost Student');"
expect_deny "principal creates school row directly (bypass create_school RPC)" "$P1_ID" \
  "insert into public.schools (name, timezone) values ('Bootleg School','Asia/Karachi');"
expect_deny "teacher edits school settings" "$T_ID" \
  "update public.schools set name='Hacked High' where id='$SCHOOL';"
expect_deny "teacher edits another user's profile" "$T_ID" \
  "update public.profiles set display_name='Owned' where id='$P1_ID';"
expect_deny "principal writes class into rival school cross-tenant" "$P1_ID" \
  "insert into public.classes (school_id, academic_year_id, name) values ('$RIVAL','$RYEAR','Trojan Class');"

echo
echo "== 5. deletes: no tenant table may be deletable =="
expect_deny "principal deletes attendance records" "$P1_ID" \
  "delete from public.attendance_records where id='$REC';"
expect_deny "principal deletes students" "$P1_ID" \
  "delete from public.students where school_id='$SCHOOL';"
expect_deny "principal deletes classes" "$P1_ID" \
  "delete from public.classes where id='$CLASS';"

echo
echo "== 6. positive controls (policies that should allow, do) =="
run_as "$P1_ID" "update public.schools set name='Secure High v2' where id='$SCHOOL' returning name;" | grep -q "Secure High v2" \
  && ok "principal updates own school" || bad "school update" "(no row returned)"
run_as "$T_ID" "update public.profiles set display_name='Tai Teacher' where id='$T_ID' returning display_name;" | grep -q "Tai Teacher" \
  && ok "user updates own profile" || bad "profile self-update" "(no row returned)"
VIS=$(run_as "$T_ID" "select count(*) from public.attendance_records r join public.attendance_sessions s on s.id=r.session_id where s.class_id='$CLASS';" | tr -d '[:space:]')
[ "$VIS" = "2" ] && ok "member still reads own school's records" || bad "member read" "$VIS"

echo
echo "== fees: teacher denial + cross-tenant (F21 / AD-28) =="
HEAD=$(run_as "$P1_ID" "insert into public.fee_heads (school_id, name, period, default_amount) values ('$SCHOOL','Tuition','monthly',1000) returning id;" | tr -d '[:space:]')
[ -n "$HEAD" ] && ok "principal sets up fee head (client write path)" || bad "fee head" "$HEAD"
run_as "$P1_ID" "insert into public.fee_assignments (school_id, fee_head_id, class_id, academic_year_id, amount) values ('$SCHOOL','$HEAD','$CLASS','$YEAR',1000);" >/dev/null
ISS=$(run_as "$P1_ID" "select created from public.issue_fee_invoices('$SCHOOL','2027-01',current_date + 7, array['$CLASS']::uuid[]);" | tr -d '[:space:]')
[ "$ISS" = "2" ] && ok "principal issues 2 invoices" || bad "issue" "$ISS"

# teacher denial: ALL FOUR fee tables return zero rows; both write RPCs forbidden
for T in fee_heads fee_assignments student_fee_invoices fee_payments; do
  CNT=$(run_as "$T_ID" "select count(*) from public.$T where school_id='$SCHOOL';" | tr -d '[:space:]')
  [ "$CNT" = "0" ] && ok "teacher denied on $T (0 rows)" || bad "teacher denial $T" "$CNT"
done
expect_error "teacher issue_fee_invoices forbidden" "$T_ID" \
  "select public.issue_fee_invoices('$SCHOOL','2027-02',current_date + 7, array['$CLASS']::uuid[]);" "forbidden"
expect_error "teacher fee_invoices_read forbidden" "$T_ID" \
  "select public.fee_invoices_read('$SCHOOL');" "forbidden"
DENYH=$(run_as "$T_ID" "insert into public.fee_heads (school_id, name, period) values ('$SCHOOL','Hack','monthly');" 2>&1)
echo "$DENYH" | grep -q "row-level security" && ok "teacher fee-head insert blocked by RLS" || bad "teacher head insert" "$DENYH"

# cross-tenant: the rival principal sees and touches nothing
XH=$(run_as "$P2_ID" "select count(*) from public.fee_heads where school_id='$SCHOOL';" | tr -d '[:space:]')
[ "$XH" = "0" ] && ok "rival principal sees zero fee heads" || bad "rival heads" "$XH"
XI=$(run_as "$P2_ID" "select count(*) from public.student_fee_invoices where school_id='$SCHOOL';" | tr -d '[:space:]')
[ "$XI" = "0" ] && ok "rival principal sees zero fee invoices" || bad "rival invoices" "$XI"
expect_error "rival issue forbidden (school invisible)" "$P2_ID" \
  "select public.issue_fee_invoices('$SCHOOL','2027-02',current_date + 7, array['$CLASS']::uuid[]);" "not_found"
expect_error "rival read forbidden" "$P2_ID" \
  "select public.fee_invoices_read('$SCHOOL');" "forbidden"
RINV=$(psql "$DB" -Atc "select id from public.student_fee_invoices where school_id='$SCHOOL' limit 1;")
expect_error "rival payment on foreign invoice rejected" "$P2_ID" \
  "select public.record_fee_payment('$SCHOOL','$RINV',100,current_date,'cash',null);" "not_found"
# composite FKs make cross-school assignment rows unexpressible
XA=$(run_as "$P1_ID" "insert into public.fee_assignments (school_id, fee_head_id, class_id, academic_year_id, amount) values ('$SCHOOL','$HEAD','$RCLASS','$YEAR',500);" 2>&1)
echo "$XA" | grep -q "violates foreign key" && ok "cross-tenant assignment unexpressible (composite FK)" || bad "cross assignment" "$XA"

echo
echo "================================"
echo "PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ] && echo "ALL RED ATTEMPTS STAYED RED" || echo "FAILURES PRESENT — SECURITY GAP"
exit $FAIL
