#!/usr/bin/env bash
# All DB/RLS/RPC/Edge suites in one run (AD-22 T3: `npm run test:db`).
#
# Defaults to the LOCAL stack. To target the cloud project instead, pass the
# same overrides the individual suites accept:
#   DB_URL=... API_URL=... ANON=... npm run test:db
set -uo pipefail
cd "$(dirname "$0")/.."

SUITES=(
  ip1_smoke.sh          # tables, RLS enabled, policy counts, signup trigger
  ip2_rpc_tests.sh      # RPC contracts + every classpulse.<code> error
  ip2_edge_tests.sh     # Edge guard chain + Mailpit delivery (auto-serves)
  ip5_security_tests.sh # cross-tenant / RPC abuse / direct-write matrix
  ip6_teacher_attendance.sh # teacher-attendance rules (AD-19)
  ip7_billing.sh        # billing ladder (AD-24/F20)
)

# The local stack must be up (or point the overrides at cloud).
if [ -z "${DB_URL:-}" ]; then
  if ! docker ps --format '{{.Names}}' | grep -q supabase_db_ClassPulse; then
    echo "Local Supabase stack is not running. Start it with: supabase start"
    exit 1
  fi
fi

TOTAL_FAIL=0
for suite in "${SUITES[@]}"; do
  echo
  echo "════════════════ scripts/$suite ════════════════"
  "./scripts/$suite"
  code=$?
  if [ "$code" -ne 0 ]; then
    echo "✗ $suite FAILED (exit $code)"
    TOTAL_FAIL=$((TOTAL_FAIL + 1))
  else
    echo "✓ $suite passed"
  fi
done

echo
echo "══════════════════════════════════════════════"
if [ "$TOTAL_FAIL" -eq 0 ]; then
  echo "ALL DB SUITES GREEN"
  exit 0
fi
echo "$TOTAL_FAIL suite(s) FAILED"
exit 1
