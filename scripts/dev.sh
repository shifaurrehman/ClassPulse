#!/usr/bin/env bash
# One-command local development (README "Local development"):
#   supabase stack (if not running) → Edge Function serve → web dev server.
# Ctrl-C stops the function + web; the Supabase stack keeps running
# (`supabase stop` when you want it gone).
set -uo pipefail
cd "$(dirname "$0")/.."

echo "==> Supabase stack"
if supabase status >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -q supabase_db_ClassPulse; then
  echo "    already running"
else
  supabase start || { echo "    failed to start"; exit 1; }
fi

echo "==> Resend mock (AD-23) — invitation emails land in Mailpit"
node scripts/resend-mock.mjs > /tmp/resend-mock.log 2>&1 &
MOCK_PID=$!

echo "==> Edge Function (send-school-invitation) — logs: /tmp/efn-serve.log"
supabase functions serve send-school-invitation --env-file supabase/.env.local > /tmp/efn-serve.log 2>&1 &
EFN_PID=$!

echo "==> Web (http://localhost:3000)"
npm run web &
WEB_PID=$!

trap 'kill $MOCK_PID $EFN_PID $WEB_PID 2>/dev/null' EXIT INT TERM
echo
echo "Mailpit inbox: http://127.0.0.1:54324  ·  Studio: http://127.0.0.1:54323"
echo "Press Ctrl-C to stop the mock + function + web (stack keeps running)."
wait
