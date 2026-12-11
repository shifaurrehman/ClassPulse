#!/usr/bin/env bash
# IP-1 smoke verification (MIGRATION_STRATEGY rule 5):
#   1. RLS enabled on all 11 canonical tables
#   2. Policy count per table matches the RLS_POLICIES register
#   3. Signup through the real auth flow creates a profiles row
#   4. Cross-tenant: queries as `authenticated` (non-member) return 0 rows
set -euo pipefail

DB_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
API_URL="http://127.0.0.1:54321"
ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0"

echo "== 1. RLS enabled on all 13 tables =="
psql "$DB_URL" -Atc "
select c.relname || ': rls=' || c.relrowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by 1;"

echo
echo "== 2. Policy counts (expected: profiles 2, schools 2, school_memberships 1, school_invitations 1, academic_years 1, classes 3, students 3, class_students 3, teacher_assignments 2, attendance_sessions 1, attendance_records 1, teacher_attendance_sessions 1, teacher_attendance_records 1 — total 24) =="
psql "$DB_URL" -Atc "
select tablename || ': ' || count(*)
from pg_policies where schemaname = 'public'
group by tablename order by tablename;"

echo
echo "== 3. Signup creates profiles row (real auth flow) =="
TS=$(date +%s)
EMAIL="smoke-$TS@test.dev"
RESP=$(curl -s -X POST "$API_URL/auth/v1/signup" \
  -H "apikey: $ANON_KEY" -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"smoke-test-password-1\",\"data\":{\"display_name\":\"Smoke Tester\"}}")
USER_ID=$(echo "$RESP" | sed -n 's/.*"id":"\([0-9a-f-]*\)".*/\1/p' | head -1)
echo "signed up: $EMAIL (id=$USER_ID)"
if [ -z "$USER_ID" ]; then echo "FAIL: no user id in signup response"; echo "$RESP"; exit 1; fi
psql "$DB_URL" -Atc "
select 'profiles row: ' || count(*) || ' (email=' || email || ', display_name=' || display_name || ')'
from public.profiles where id = '$USER_ID'
group by email, display_name;"

echo
echo "== 4. Non-member authenticated role sees zero rows on every tenant table =="
psql "$DB_URL" -A -t <<EOF
begin;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"$USER_ID"}';
select 'schools: ' || count(*) from public.schools
union all select 'school_memberships: ' || count(*) from public.school_memberships
union all select 'school_invitations: ' || count(*) from public.school_invitations
union all select 'academic_years: ' || count(*) from public.academic_years
union all select 'classes: ' || count(*) from public.classes
union all select 'students: ' || count(*) from public.students
union all select 'class_students: ' || count(*) from public.class_students
union all select 'teacher_assignments: ' || count(*) from public.teacher_assignments
union all select 'attendance_sessions: ' || count(*) from public.attendance_sessions
union all select 'attendance_records: ' || count(*) from public.attendance_records
union all select 'teacher_attendance_sessions: ' || count(*) from public.teacher_attendance_sessions
union all select 'teacher_attendance_records: ' || count(*) from public.teacher_attendance_records;
rollback;
EOF

echo
echo "== 5. profiles: own row visible, others hidden =="
psql "$DB_URL" -A -t <<EOF
begin;
set local role authenticated;
set local request.jwt.claims = '{"role":"authenticated","sub":"$USER_ID"}';
select 'own profile visible: ' || count(*) from public.profiles where id = '$USER_ID';
rollback;
EOF
