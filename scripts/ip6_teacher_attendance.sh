#!/usr/bin/env bash
# IP-6 verification: vice_principal role + teacher attendance (AD-18/AD-19).
# Real flows throughout (signup → create_school → invitations → submit);
# expect_error/expect_deny follow the ip2/ip5 conventions.
set -uo pipefail

DB="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
API="${API_URL:-http://127.0.0.1:54321}"
ANON="${ANON:-eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0}"

TS=$(date +%s)
P_EMAIL="ta-p-$TS@test.dev"
V_EMAIL="ta-vp-$TS@test.dev"
T_EMAIL="ta-t-$TS@test.dev"
P2_EMAIL="ta-p2-$TS@test.dev"
PASS=0; FAIL=0

signup() {
  curl -s -X POST "$API/auth/v1/signup" -H "apikey: $ANON" -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"test-password-$TS\",\"data\":{\"display_name\":\"$2\"}}" \
    | sed -n 's/.*"id":"\([0-9a-f-]*\)".*/\1/p' | head -1
}

run_as() {
  psql "$DB" -A -t <<EOF 2>&1 | grep -v -E '^(SET|BEGIN|ROLLBACK)$|^(INSERT|UPDATE|DELETE) [0-9]'
set role authenticated;
set request.jwt.claims = '{"sub":"$1","role":"authenticated"}';
$2
EOF
}

ok()   { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad()  { echo "  FAIL: $1"; [ -n "${2:-}" ] && echo "$2" | sed 's/^/        /'; FAIL=$((FAIL+1)); }

expect_error() { # label, user_id, sql, code
  local out
  out=$(run_as "$2" "$3")
  if echo "$out" | grep -q "classpulse.$4"; then ok "$1 → $4"; else bad "$1 (wanted $4)" "$out"; fi
}

echo "== signups (real auth flow) =="
P_ID=$(signup "$P_EMAIL" "Pam Principal")
V_ID=$(signup "$V_EMAIL" "Vera Vice")
T_ID=$(signup "$T_EMAIL" "Tess Teacher")
P2_ID=$(signup "$P2_EMAIL" "Rex Rival")
for id in "$P_ID" "$V_ID" "$T_ID" "$P2_ID"; do
  [ ${#id} -eq 36 ] || { echo "FAIL: signup did not return a user id"; exit 1; }
done
echo "  p=$P_ID vp=$V_ID t=$T_ID p2=$P2_ID"

SCHOOL=$(run_as "$P_ID" "select (public.create_school('Teacher Attendance High','Asia/Karachi')).id;" | tr -d '[:space:]')
RIVAL=$(run_as "$P2_ID" "select (public.create_school('Teacher Attendance Rival','Asia/Karachi')).id;" | tr -d '[:space:]')
[ ${#SCHOOL} -eq 36 ] && [ ${#RIVAL} -eq 36 ] && ok "two schools created" || bad "create_school" "$SCHOOL / $RIVAL"

echo
echo "== invitations carry a role (AD-18) =="
VTOKEN=$(run_as "$P_ID" "select r.token from public.create_school_invitation('$SCHOOL','$V_EMAIL','vice_principal') r;" | head -1)
[ -n "$VTOKEN" ] && ok "vice_principal invitation issued" || bad "vp invite" "$VTOKEN"
TTOKEN=$(run_as "$P_ID" "select r.token from public.create_school_invitation('$SCHOOL','$T_EMAIL') r;" | head -1)
[ -n "$TTOKEN" ] && ok "teacher invitation issued via 2-arg back-compat default" || bad "teacher invite" "$TTOKEN"

expect_error "invalid invitation role" "$P_ID" \
  "select public.create_school_invitation('$SCHOOL','x-$TS@test.dev','admin');" "invalid_input"

VROLE=$(run_as "$V_ID" "select r.role from public.accept_school_invitation('$VTOKEN') r;" | tr -d '[:space:]')
[ "$VROLE" = "vice_principal" ] && ok "accept returns vice_principal role" || bad "vp accept role" "$VROLE"
run_as "$T_ID" "select public.accept_school_invitation('$TTOKEN');" >/dev/null
TROLE=$(run_as "$T_ID" "select role from public.school_memberships where school_id='$SCHOOL' and profile_id='$T_ID';" | tr -d '[:space:]')
[ "$TROLE" = "teacher" ] && ok "teacher membership created with default role" || bad "teacher role" "$TROLE"

# After acceptance V is a member, so the invite guard reaches the role check.
expect_error "vice principal cannot invite" "$V_ID" \
  "select public.create_school_invitation('$SCHOOL','y-$TS@test.dev','teacher');" "forbidden"

TMEM=$(run_as "$P_ID" "select id from public.school_memberships where school_id='$SCHOOL' and profile_id='$T_ID';" | tr -d '[:space:]')

echo
echo "== submit_teacher_attendance authorization =="
expect_error "teacher cannot submit" "$T_ID" \
  "select public.submit_teacher_attendance('$SCHOOL','[]'::jsonb);" "forbidden"
expect_error "rival principal cannot submit cross-school" "$P2_ID" \
  "select public.submit_teacher_attendance('$SCHOOL','[]'::jsonb);" "forbidden"
# Rival school has no teachers: the empty-roster invalid_input proves the rival
# PRINCIPAL passed the role gate (authorization comes before roster validation).
expect_error "rival principal passes role gate (fails on empty roster instead)" "$P2_ID" \
  "select public.submit_teacher_attendance('$RIVAL','[]'::jsonb);" "invalid_input"

echo
echo "== submission validation (AR-08/AR-05 analogues) =="
expect_error "empty records" "$V_ID" \
  "select public.submit_teacher_attendance('$SCHOOL','[]'::jsonb);" "invalid_input"
expect_error "bad status" "$V_ID" \
  "select public.submit_teacher_attendance('$SCHOOL','[{\"membership_id\":\"$TMEM\",\"status\":\"excused\"}]'::jsonb);" "invalid_input"
expect_error "unknown membership (roster mismatch)" "$V_ID" \
  "select public.submit_teacher_attendance('$SCHOOL','[{\"membership_id\":\"$P_ID\",\"status\":\"present\"}]'::jsonb);" "roster_mismatch"

RESULT=$(run_as "$V_ID" "select * from public.submit_teacher_attendance('$SCHOOL','[{\"membership_id\":\"$TMEM\",\"status\":\"present\"}]'::jsonb);")
echo "$RESULT" | grep -qE "^[0-9a-f-]+\|1\|0\|0$" && ok "vp submits: 1 present, 0 absent, 0 late" || bad "submit" "$RESULT"

expect_error "duplicate submission (one per school per day)" "$P_ID" \
  "select public.submit_teacher_attendance('$SCHOOL','[{\"membership_id\":\"$TMEM\",\"status\":\"present\"}]'::jsonb);" "already_submitted"

echo
echo "== reads + hardening =="
SESSN=$(run_as "$V_ID" "select count(*) from public.teacher_attendance_sessions where school_id='$SCHOOL';" | tr -d '[:space:]')
[ "$SESSN" = "1" ] && ok "member reads own school's session" || bad "session read" "$SESSN"
OUTSIDER=$(run_as "$P2_ID" "select count(*) from public.teacher_attendance_records where school_id='$SCHOOL';" | tr -d '[:space:]')
[ "$OUTSIDER" = "0" ] && ok "cross-tenant teacher records invisible" || bad "cross-tenant" "$OUTSIDER"
DIRECT=$(run_as "$V_ID" "insert into public.teacher_attendance_records (session_id, school_id, membership_id, status) select id, '$SCHOOL', '$TMEM', 'absent' from public.teacher_attendance_sessions where school_id='$SCHOOL' limit 1;" 2>&1)
echo "$DIRECT" | grep -qi "permission denied" && ok "direct INSERT denied (RPC-only writes)" || bad "direct insert" "$DIRECT"
IMMUTABLE=$(run_as "$P_ID" "update public.teacher_attendance_records set status='late' where school_id='$SCHOOL';" 2>&1)
echo "$IMMUTABLE" | grep -qiE "permission denied" && ok "no update path (immutable day, AD-19)" || bad "update path" "$IMMUTABLE"

echo
echo "================================"
echo "PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ] && echo "ALL GREEN" || echo "FAILURES PRESENT"
exit $FAIL
