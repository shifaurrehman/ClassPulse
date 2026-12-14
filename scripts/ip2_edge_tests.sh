#!/usr/bin/env bash
# IP-2 Edge Function verification: fail-closed guard chain per EDGE_FUNCTIONS.md.
# Delivery is exercised via the local SMTP fallback into Mailpit (AD-23) — no
# external mail provider is ever contacted by this script.
set -uo pipefail

DB="postgresql://postgres:postgres@127.0.0.1:54322/postgres"
API="http://127.0.0.1:54321"
FN="$API/functions/v1/send-school-invitation"
MAILPIT="http://127.0.0.1:54324"
ANON="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0"

# Serve the function + Resend mock ourselves if nobody is (cleaned up on exit).
SERVE_PID=""
MOCK_PID=""
if ! curl -s -o /dev/null --max-time 2 -X POST "$FN" -H "Content-Type: application/json" -d '{}' | grep -q invalid_input; then
  echo "== starting resend-mock + supabase functions serve (auto) =="
  node "$(dirname "$0")/resend-mock.mjs" > /tmp/resend-mock.log 2>&1 &
  MOCK_PID=$!
  supabase functions serve send-school-invitation --env-file supabase/.env.local > /tmp/efn-serve.log 2>&1 &
  SERVE_PID=$!
  for _ in $(seq 1 30); do
    curl -s -X POST "$FN" -H "Content-Type: application/json" -d '{}' | grep -q invalid_input && break
    sleep 1
  done
fi
cleanup() {
  [ -n "$MOCK_PID" ] && kill "$MOCK_PID" 2>/dev/null
  [ -n "$SERVE_PID" ] && pkill -P "$SERVE_PID" 2>/dev/null; kill "$SERVE_PID" 2>/dev/null
}
trap cleanup EXIT

TS=$(date +%s)
P_EMAIL="efn-p-$TS@test.dev"
T_EMAIL="efn-t-$TS@test.dev"
PASS=0; FAIL=0
ok()  { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad() { echo "  FAIL: $1"; [ -n "${2:-}" ] && echo "$2" | sed 's/^/        /'; FAIL=$((FAIL+1)); }

signup() {
  curl -s -X POST "$API/auth/v1/signup" -H "apikey: $ANON" -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"test-password-$TS\",\"data\":{\"display_name\":\"$2\"}}" \
    | sed -n 's/.*"id":"\([0-9a-f-]*\)".*/\1/p' | head -1
}
signin() { # prints access_token
  curl -s -X POST "$API/auth/v1/token?grant_type=password" -H "apikey: $ANON" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$1\",\"password\":\"test-password-$TS\"}" \
    | sed -n 's/.*"access_token":"\([^"]*\)".*/\1/p'
}
run_as() {
  psql "$DB" -A -t <<EOF | grep -v -E '^(SET|BEGIN|ROLLBACK)$|^(INSERT|UPDATE|DELETE) [0-9]'
set role authenticated;
set request.jwt.claims = '{"sub":"$1","role":"authenticated"}';
$2
EOF
}

echo "== setup (real flows) =="
P_ID=$(signup "$P_EMAIL" "Edge Principal")
T_ID=$(signup "$T_EMAIL" "Edge Teacher")
P_TOKEN=$(signin "$P_EMAIL")
T_TOKEN=$(signin "$T_EMAIL")
SCHOOL=$(run_as "$P_ID" "select (public.create_school('Edge Test School','Asia/Karachi')).id;" | tr -d '[:space:]')
INV=$(run_as "$P_ID" "select r.invitation_id, r.token from public.create_school_invitation('$SCHOOL','$T_EMAIL') r;")
INV_ID=$(echo "$INV" | awk -F'|' '{print $1}')
TOKEN=$(echo "$INV" | awk -F'|' '{print $2}')
[ -n "$INV_ID" ] && [ -n "$TOKEN" ] && ok "principal + school + invitation created" || bad "setup" "$INV"

call() { # jwt, body -> "HTTP<code> <body>"
  curl -s -X POST "$FN" -H "Authorization: Bearer $1" -H "Content-Type: application/json" \
    -d "$2" -w " HTTP%{http_code}"
}

APP_URL=${APP_URL:-$(sed -n 's/^APP_URL=//p' supabase/.env.local 2>/dev/null | head -1)}
APP_URL=${APP_URL#\"}
APP_URL=${APP_URL%\"}
APP_URL=${APP_URL:-http://localhost:3000}
APP_ORIGIN=$(python3 -c 'import sys; from urllib.parse import urlsplit; u=urlsplit(sys.argv[1]); print(f"{u.scheme}://{u.netloc}")' "$APP_URL")

echo
echo "== guard chain (fail-closed, in order) =="
R=$(curl -s -i -X OPTIONS "$FN" \
  -H "Origin: $APP_ORIGIN" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: authorization, apikey, content-type")
echo "$R" | grep -q "HTTP/1.1 200" \
  && echo "$R" | grep -qi "Access-Control-Allow-Origin:" \
  && echo "$R" | grep -qi "Access-Control-Allow-Headers:.*authorization" \
  && echo "$R" | grep -qi "Access-Control-Allow-Methods:.*POST" \
  && ok "browser CORS preflight → 200 with required headers" || bad "CORS preflight" "$R"

R=$(curl -s -i -X POST "$FN" \
  -H "Origin: $APP_ORIGIN" \
  -H "Authorization: Bearer $P_TOKEN" \
  -H "Content-Type: application/json" -d '{}')
echo "$R" | grep -q "HTTP/1.1 400" \
  && echo "$R" | grep -qi "Access-Control-Allow-Origin: \*" \
  && ok "function response includes wildcard CORS origin" || bad "function CORS response" "$R"

R=$(curl -s -X POST "$FN" -H "Content-Type: application/json" -d '{}' -w " HTTP%{http_code}")
echo "$R" | grep -q "HTTP401" && ok "no JWT → 401" || bad "no JWT" "$R"

R=$(call "$P_TOKEN" '{}')
echo "$R" | grep -q "HTTP400" && echo "$R" | grep -q "invalid_input" && ok "empty body → 400 invalid_input" || bad "empty body" "$R"

R=$(call "$P_TOKEN" '{"invitationId":"not-a-uuid","token":"x"}')
echo "$R" | grep -q "HTTP400" && ok "malformed uuid → 400" || bad "malformed uuid" "$R"

R=$(call "$P_TOKEN" "{\"invitationId\":\"00000000-0000-0000-0000-000000000000\",\"token\":\"$TOKEN\"}")
echo "$R" | grep -q "HTTP404" && echo "$R" | grep -q "invitation_not_found" && ok "unknown invitation → 404" || bad "unknown invitation" "$R"

R=$(call "$P_TOKEN" "{\"invitationId\":\"$INV_ID\",\"token\":\"wrong-token-value\"}")
echo "$R" | grep -q "HTTP403" && echo "$R" | grep -q "token_mismatch" && ok "wrong token → 403 token_mismatch" || bad "token mismatch" "$R"

R=$(call "$T_TOKEN" "{\"invitationId\":\"$INV_ID\",\"token\":\"$TOKEN\"}")
echo "$R" | grep -q "HTTP403" && echo "$R" | grep -q "forbidden" && ok "non-principal caller → 403 forbidden" || bad "non-principal" "$R"

echo
echo "== email delivery (Resend mock → Mailpit, AD-23) =="
R=$(call "$P_TOKEN" "{\"invitationId\":\"$INV_ID\",\"token\":\"$TOKEN\"}")
echo "$R" | grep -q "HTTP200" && echo "$R" | grep -q '"sent":true' && ok "happy path → 200 {\"sent\":true}" || bad "happy path send" "$R"
sleep 1
M=$(curl -s "$MAILPIT/api/v1/messages?limit=10")
echo "$M" | grep -q "$T_EMAIL" && ok "invite email arrived in Mailpit for $T_EMAIL" || bad "mailpit arrival" "$(echo "$M" | head -c 300)"
echo "$M" | grep -q "invited to join" && ok "email subject rendered" || bad "mailpit subject" "$(echo "$M" | head -c 300)"
SENT=$(psql "$DB" -Atc "select email_sent_at is not null from public.school_invitations where id='$INV_ID';")
[ "$SENT" = "t" ] && ok "email_sent_at stamped on the invitation" || bad "email_sent_at stamp" "$SENT"

# teacher accepts, then invitation is no longer sendable
run_as "$T_ID" "select public.accept_school_invitation('$TOKEN');" >/dev/null 2>&1
R=$(call "$P_TOKEN" "{\"invitationId\":\"$INV_ID\",\"token\":\"$TOKEN\"}")
echo "$R" | grep -q "HTTP409" && echo "$R" | grep -q "invitation_not_sendable" && ok "accepted invitation → 409 invitation_not_sendable" || bad "not_sendable" "$R"

echo
echo "================================"
echo "PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ] && echo "ALL GREEN" || echo "FAILURES PRESENT"
exit $FAIL
