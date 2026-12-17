#!/usr/bin/env bash
# Export the demo-school snapshot for the public read-only /demo pages
# (issue #51, AD-27). READ-ONLY: this script never writes to the database —
# the demo data itself is created by scripts/seed_demo.sh through the real
# flows (TD-10 discipline). Run it after seeding whenever the seed shape
# changes; the snapshot is committed so the demo renders without a stack.
#
#   bash scripts/seed_demo.sh && bash scripts/export_demo_snapshot.sh
#
# Output: web/src/demo/snapshot.json (imported by web/src/lib/demo-snapshot.ts).

set -uo pipefail

DB="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
OUT="web/src/demo/snapshot.json"

SCHOOL=$(psql "$DB" -Atc "select id from public.schools where name = 'Demo Valley School' limit 1")
if [ -z "$SCHOOL" ]; then
  echo "Demo Valley School not found — run scripts/seed_demo.sh first (local stack only)." >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT")"

psql "$DB" -At -v school="$SCHOOL" <<SQL > "$OUT.tmp"
select jsonb_pretty(jsonb_build_object(
  'exported_at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'school', (select jsonb_build_object('name', name, 'timezone', timezone)
             from public.schools where id = :'school'),
  'year_label', (select coalesce(max(label), '') from public.academic_years where school_id = :'school'),
  'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'archived_at', archived_at) order by name), '[]'::jsonb)
              from public.classes where school_id = :'school'),
  'students', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'full_name', full_name, 'inactive_at', inactive_at) order by full_name), '[]'::jsonb)
               from public.students where school_id = :'school'),
  'enrollments', (select coalesce(jsonb_agg(jsonb_build_object('class_id', class_id, 'student_id', student_id, 'status', status)), '[]'::jsonb)
                  from public.class_students where school_id = :'school'),
  'sessions', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'class_id', class_id, 'session_date', session_date, 'submitted_at', submitted_at, 'submitted_by', submitted_by) order by session_date, class_id), '[]'::jsonb)
              from public.attendance_sessions where school_id = :'school'),
  'records', (select coalesce(jsonb_agg(jsonb_build_object('session_id', session_id, 'student_id', student_id, 'status', status)), '[]'::jsonb)
             from public.attendance_records where school_id = :'school'),
  'teacher_sessions', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'session_date', session_date, 'submitted_by', submitted_by) order by session_date), '[]'::jsonb)
                       from public.teacher_attendance_sessions where school_id = :'school'),
  'teacher_records', (select coalesce(jsonb_agg(jsonb_build_object('session_id', session_id, 'membership_id', membership_id, 'status', status)), '[]'::jsonb)
                      from public.teacher_attendance_records where school_id = :'school'),
  'members', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'profile_id', m.profile_id, 'role', m.role, 'display_name', p.display_name)), '[]'::jsonb)
              from public.school_memberships m join public.profiles p on p.id = m.profile_id
              where m.school_id = :'school')
));
SQL

# Sanity: the file must parse and carry every top-level key.
node -e "
const fs = require('fs');
const s = JSON.parse(fs.readFileSync('$OUT.tmp', 'utf8'));
const keys = ['exported_at','school','year_label','classes','students','enrollments','sessions','records','teacher_sessions','teacher_records','members'];
for (const k of keys) if (!(k in s)) { console.error('snapshot missing key: ' + k); process.exit(1); }
console.log('snapshot ok:', s.classes.length, 'classes,', s.students.length, 'students,', s.sessions.length, 'sessions,', s.records.length, 'records');
"

mv "$OUT.tmp" "$OUT"
echo "wrote $OUT"
