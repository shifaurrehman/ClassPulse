#!/usr/bin/env bash
# Demo seed for the premium dashboard (LOCAL STACK ONLY).
#
# Everything the real flows allow goes through them: signup → create_school →
# classes/students/roster (principal RLS writes) → invitations → assignment →
# today's submissions → one audited correction.
#
# ONE harness exception (ip2 precedent): backdated sessions for days -6..-1 are
# inserted as the postgres service role, because submit_attendance rejects any
# date but the School-local today (AR-08) — a 7-day trend cannot be produced
# through the real flow by construction.
#
# Re-runnable: deletes the demo users first (cascades to all their data).
# (No -e, matching the ip2/ip5 scripts: silent run_as calls exit 1 via grep.)
set -uo pipefail

DB="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
API="http://127.0.0.1:54321"
ANON="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0"

P_EMAIL="principal@demo.test"
T1_EMAIL="taylor@demo.test"
T2_EMAIL="morgan@demo.test"
V_EMAIL="vice@demo.test"
PASS="demo-password-1"
TZ="Asia/Karachi"

signup() { # email, display_name -> prints user uuid
  curl -s -X POST "$API/auth/v1/signup" -H "apikey: $ANON" -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"$PASS\",\"data\":{\"display_name\":\"$2\"}}" \
    | sed -n 's/.*"id":"\([0-9a-f-]*\)".*/\1/p' | head -1
}

run_as() { # user_id, sql -> rows
  psql "$DB" -A -t <<EOF 2>&1 | grep -v -E '^(SET|BEGIN|ROLLBACK)$|^(INSERT|UPDATE|DELETE) [0-9]'
set role authenticated;
set request.jwt.claims = '{"sub":"$1","role":"authenticated"}';
$2
EOF
}

echo "== clean slate (re-runnable) =="
# profiles.id is trigger-linked to auth.users (no FK — 00002), so both must go;
# profile deletion cascades memberships/assignments/sessions for these users.
psql "$DB" -q -c "delete from public.profiles where email in ('$P_EMAIL','$T1_EMAIL','$T2_EMAIL','$V_EMAIL'); delete from auth.users where email in ('$P_EMAIL','$T1_EMAIL','$T2_EMAIL','$V_EMAIL');"

echo "== signups (real auth flow) =="
P_ID=$(signup "$P_EMAIL" "Priya Principal")
T1_ID=$(signup "$T1_EMAIL" "Taylor Teacher")
T2_ID=$(signup "$T2_EMAIL" "Morgan Teacher")
V_ID=$(signup "$V_EMAIL" "Vera Vice")
echo "  principal=$P_ID taylor=$T1_ID morgan=$T2_ID vice=$V_ID"
for id in "$P_ID" "$T1_ID" "$T2_ID" "$V_ID"; do
  [ ${#id} -eq 36 ] || { echo "FAIL: signup did not return a user id"; exit 1; }
done

echo "== school (create_school RPC) =="
SCHOOL=$(run_as "$P_ID" "select (public.create_school('Demo Valley School','$TZ')).id;" | tr -d '[:space:]')
[ ${#SCHOOL} -eq 36 ] || { echo "FAIL: create_school → $SCHOOL"; exit 1; }
YEAR=$(run_as "$P_ID" "select id from public.academic_years where school_id='$SCHOOL' and is_current;" | tr -d '[:space:]')
echo "  school=$SCHOOL year=$YEAR"

echo "== classes + roster (principal RLS writes) =="
run_as "$P_ID" "
insert into public.classes (school_id, academic_year_id, name) values
  ('$SCHOOL','$YEAR','Grade 5 - A'),
  ('$SCHOOL','$YEAR','Grade 6 - B'),
  ('$SCHOOL','$YEAR','Grade 7 - C'),
  ('$SCHOOL','$YEAR','Grade 8 - D');" >/dev/null

run_as "$P_ID" "
insert into public.students (school_id, full_name) values
  ('$SCHOOL','Aisha Khan'), ('$SCHOOL','Bilal Ahmed'), ('$SCHOOL','Sana Malik'),
  ('$SCHOOL','Omar Farooq'), ('$SCHOOL','Zara Sheikh'), ('$SCHOOL','Hassan Raza'),
  ('$SCHOOL','Fatima Noor'), ('$SCHOOL','Ali Hamza'), ('$SCHOOL','Maryam Javed'),
  ('$SCHOOL','Usman Tariq'), ('$SCHOOL','Hira Aslam'), ('$SCHOOL','Danish Iqbal'),
  ('$SCHOOL','Noor Fatima'), ('$SCHOOL','Kamran Ali'), ('$SCHOOL','Sobia Anwar'),
  ('$SCHOOL','Rehan Yousaf'), ('$SCHOOL','Areeba Shah'), ('$SCHOOL','Talha Nadeem');" >/dev/null

run_as "$P_ID" "
insert into public.class_students (school_id, class_id, student_id, academic_year_id)
select '$SCHOOL', c.id, s.id, '$YEAR'
from public.classes c
join public.students s on s.school_id = '$SCHOOL'
where c.school_id = '$SCHOOL'
  and ((c.name = 'Grade 5 - A' and s.full_name in ('Aisha Khan','Bilal Ahmed','Sana Malik','Omar Farooq','Zara Sheikh'))
    or (c.name = 'Grade 6 - B' and s.full_name in ('Hassan Raza','Fatima Noor','Ali Hamza','Maryam Javed','Usman Tariq'))
    or (c.name = 'Grade 7 - C' and s.full_name in ('Hira Aslam','Danish Iqbal','Noor Fatima','Kamran Ali','Sobia Anwar'))
    or (c.name = 'Grade 8 - D' and s.full_name in ('Rehan Yousaf','Areeba Shah','Talha Nadeem')));" >/dev/null

CLASS_A=$(run_as "$P_ID" "select id from public.classes where school_id='$SCHOOL' and name='Grade 5 - A';" | tr -d '[:space:]')
CLASS_B=$(run_as "$P_ID" "select id from public.classes where school_id='$SCHOOL' and name='Grade 6 - B';" | tr -d '[:space:]')
CLASS_C=$(run_as "$P_ID" "select id from public.classes where school_id='$SCHOOL' and name='Grade 7 - C';" | tr -d '[:space:]')
CLASS_D=$(run_as "$P_ID" "select id from public.classes where school_id='$SCHOOL' and name='Grade 8 - D';" | tr -d '[:space:]')
echo "  classes: A=$CLASS_A B=$CLASS_B C=$CLASS_C D=$CLASS_D"

echo "== teachers: invite → accept → assign (real RPCs) =="
for pair in "$T1_EMAIL|$T1_ID|Taylor" "$T2_EMAIL|$T2_ID|Morgan"; do
  IFS='|' read -r email uid label <<<"$pair"
  TOKEN=$(run_as "$P_ID" "select r.token from public.create_school_invitation('$SCHOOL','$email') r;" | head -1)
  run_as "$uid" "select public.accept_school_invitation('$TOKEN');" >/dev/null
done
T1_MEM=$(run_as "$T1_ID" "select id from public.school_memberships where school_id='$SCHOOL' and profile_id='$T1_ID';" | tr -d '[:space:]')
T2_MEM=$(run_as "$T2_ID" "select id from public.school_memberships where school_id='$SCHOOL' and profile_id='$T2_ID';" | tr -d '[:space:]')
run_as "$P_ID" "select public.assign_teacher_to_class('$CLASS_A','$T1_MEM');" >/dev/null
run_as "$P_ID" "select public.assign_teacher_to_class('$CLASS_B','$T1_MEM');" >/dev/null
run_as "$P_ID" "select public.assign_teacher_to_class('$CLASS_C','$T2_MEM');" >/dev/null
echo "  taylor → 5-A, 6-B · morgan → 7-C · 8-D unassigned"

echo "== vice principal: invite as vice_principal → accept (AD-18) =="
VTOKEN=$(run_as "$P_ID" "select r.token from public.create_school_invitation('$SCHOOL','$V_EMAIL','vice_principal') r;" | head -1)
run_as "$V_ID" "select public.accept_school_invitation('$VTOKEN');" >/dev/null
echo "  vice@demo.test joined as vice_principal"

TODAY=$(run_as "$P_ID" "select ((now() at time zone '$TZ')::date)::text;" | tr -d '[:space:]')

echo "== today: 3 of 4 classes submit (real RPC; deterministic mixes) =="
submit() { # user_id, class_id, late_rn, absent_rn
  run_as "$1" "select public.submit_attendance('$2','$TODAY', (
    select coalesce(jsonb_agg(jsonb_build_object('student_id', student_id, 'status', status)), '[]'::jsonb)
    from (
      select student_id,
        case when rn = $3 then 'late' when rn = $4 then 'absent' else 'present' end as status
      from (select student_id, row_number() over (order by student_id) as rn
            from public.class_students where class_id = '$2' and status = 'active') ranked
    ) roster_json));" >/dev/null
}
submit "$T1_ID" "$CLASS_A" 2 5
submit "$T1_ID" "$CLASS_B" 3 0
submit "$T2_ID" "$CLASS_C" 4 1
echo "  submitted 5-A, 6-B, 7-C; 8-D left not-submitted"

echo "== one audited correction (principal) =="
SESS=$(run_as "$P_ID" "select id from public.attendance_sessions where class_id='$CLASS_A' and session_date='$TODAY';" | tr -d '[:space:]')
REC=$(run_as "$P_ID" "select r.id from public.attendance_records r where r.session_id='$SESS' and r.status='present' limit 1;" | tr -d '[:space:]')
run_as "$P_ID" "select public.correct_attendance('$SESS','[{\"record_id\":\"$REC\",\"status\":\"late\"}]'::jsonb,'bus delay — arrived after assembly');" >/dev/null
echo "  corrected one 5-A record to late"

echo "== teacher attendance today (submit_teacher_attendance RPC as VP) =="
run_as "$V_ID" "select public.submit_teacher_attendance('$SCHOOL','[{\"membership_id\":\"$T1_MEM\",\"status\":\"present\"},{\"membership_id\":\"$T2_MEM\",\"status\":\"absent\"}]'::jsonb);" >/dev/null
echo "  taylor present · morgan absent"

echo "== harness exception: backfill days -6..-1 as postgres =="
psql "$DB" -q <<EOF
do \$\$
declare
  d int; cls uuid; sess uuid;
  classes uuid[] := array['$CLASS_A','$CLASS_B','$CLASS_C','$CLASS_D'];
begin
  for d in 1..6 loop
    foreach cls in array classes loop
      if cls = '$CLASS_D' and d in (2, 5) then continue; end if;
      insert into public.attendance_sessions (school_id, class_id, session_date, submitted_by)
        values ('$SCHOOL', cls, (((now() at time zone '$TZ')::date) - d), '$T1_ID')
        returning id into sess;
      insert into public.attendance_records (session_id, school_id, student_id, status)
      select sess, '$SCHOOL', cs.student_id,
        case when (abs(hashtext(cs.student_id::text)) + d) % 11 = 0 then 'absent'
             when (abs(hashtext(cs.student_id::text)) + d) % 6 = 0 then 'late'
             else 'present' end
      from public.class_students cs
      where cs.class_id = cls and cs.status = 'active';
    end loop;
  end loop;
  -- teacher attendance backfill (same harness exception)
  for d in 1..6 loop
    insert into public.teacher_attendance_sessions (school_id, session_date, submitted_by)
      values ('$SCHOOL', (((now() at time zone '$TZ')::date) - d), '$V_ID')
      returning id into sess;
    insert into public.teacher_attendance_records (session_id, school_id, membership_id, status)
    select sess, '$SCHOOL', m.id,
      case when (abs(hashtext(m.id::text)) + d) % 9 = 0 then 'absent'
           when (abs(hashtext(m.id::text)) + d) % 5 = 0 then 'late'
           else 'present' end
    from public.school_memberships m
    where m.school_id = '$SCHOOL' and m.role = 'teacher';
  end loop;
end \$\$;
EOF
echo "  backfilled (8-D skipped on two days for visible gaps)"

echo
echo "=========================================="
echo "Demo data ready. Log in on the web app:"
echo "  principal:     $P_EMAIL / $PASS   (full dashboard)"
echo "  vice principal: $V_EMAIL / $PASS   (takes teacher attendance)"
echo "  teacher:       $T1_EMAIL / $PASS   (teacher view, 2 classes)"
echo "=========================================="
psql "$DB" -Atc "
select 'school=' || (select count(*) from public.schools where id='$SCHOOL')
  || ' classes=' || (select count(*) from public.classes where school_id='$SCHOOL')
  || ' students=' || (select count(*) from public.students where school_id='$SCHOOL')
  || ' sessions=' || (select count(*) from public.attendance_sessions where school_id='$SCHOOL')
  || ' records=' || (select count(*) from public.attendance_records where school_id='$SCHOOL')
  || ' teacher_sessions=' || (select count(*) from public.teacher_attendance_sessions where school_id='$SCHOOL')
  || ' teacher_records=' || (select count(*) from public.teacher_attendance_records where school_id='$SCHOOL');"
