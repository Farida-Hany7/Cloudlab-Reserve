#!/usr/bin/env bash
# CloudLab Reserve - API smoke test (Workflows A & B)
#
# Usage:
#   bash tests/smoke_test.sh                              # local docker compose (http://localhost, port 80)
#   BASE_URL=http://<EC2-PUBLIC-IP> bash tests/smoke_test.sh
#   RUN_S3=0 bash tests/smoke_test.sh                     # skip S3 tests (no AWS credentials / bucket yet)
#
# Notes:
#  - Assumes the seed data exists (equipment id 1 = Available, id 3 = Under Maintenance).
#  - Uses a random future slot each run, so it can be re-run without conflicts.
#  - Exit code is 0 only if every check passed.

BASE_URL="${BASE_URL:-http://localhost}"
RUN_S3="${RUN_S3:-1}"
pass=0
fail=0

STATUS=""
BODY=""
ROLE="Student"   # sent as X-User-Role header (see API contract)

call() { # call METHOD PATH [JSON_BODY]
  local m="$1" p="$2" d="$3" resp
  if [ -n "$d" ]; then
    resp=$(curl -s -w '\n%{http_code}' -X "$m" "$BASE_URL$p" -H 'Content-Type: application/json' -H "X-User-Role: $ROLE" -d "$d")
  else
    resp=$(curl -s -w '\n%{http_code}' -H "X-User-Role: $ROLE" -X "$m" "$BASE_URL$p")
  fi
  STATUS=$(printf '%s' "$resp" | tail -n1)
  BODY=$(printf '%s' "$resp" | sed '$d')
}

check() { # check "name" expected actual
  if [ "$2" = "$3" ]; then
    echo "PASS: $1"
    pass=$((pass + 1))
  else
    echo "FAIL: $1 (expected $2, got $3)"
    fail=$((fail + 1))
  fi
}

check_contains() { # check_contains "name" "needle" "haystack"
  if printf '%s' "$3" | grep -q "$2"; then
    echo "PASS: $1"
    pass=$((pass + 1))
  else
    echo "FAIL: $1 (did not find '$2')"
    fail=$((fail + 1))
  fi
}

get_id() { printf '%s' "$BODY" | sed -n 's/.*"id":\([0-9]*\).*/\1/p' | head -n1; }

# Random future slot so the test can be repeated
M=$(printf "%02d" $((RANDOM % 12 + 1)))
D=$(printf "%02d" $((RANDOM % 28 + 1)))
START="2031-$M-${D}T10:00:00"
END="2031-$M-${D}T11:00:00"
OVER_START="2031-$M-${D}T10:30:00"
OVER_END="2031-$M-${D}T11:30:00"
OTHER_START="2031-$M-${D}T14:00:00"
OTHER_END="2031-$M-${D}T15:00:00"

echo "== CloudLab Reserve smoke test =="
echo "Target: $BASE_URL"
echo

echo "-- Health & catalogue --"
call GET /api/health
check "GET /api/health" 200 "$STATUS"
check_contains "Health reports DB connected" '"database":"connected"' "$BODY"

call GET /api/equipment
check "GET /api/equipment" 200 "$STATUS"

echo
echo "-- Equipment administration (Lab Engineer) --"
ROLE="Lab Engineer"
call POST /api/equipment '{"name":"Smoke Test Scope","category":"Electronics","description":"temporary item created by smoke test"}'
check "Create equipment" 201 "$STATUS"
EQID=$(get_id)

call POST /api/equipment '{"category":"Electronics"}'
check "Create equipment without name rejected" 400 "$STATUS"

if [ -n "$EQID" ]; then
  call PUT "/api/equipment/$EQID" '{"status":"Under Maintenance"}'
  check "Mark equipment Under Maintenance" 200 "$STATUS"
  check_contains "Status updated" 'Under Maintenance' "$BODY"
fi

call PUT /api/equipment/999999 '{"status":"Available"}'
check "Update unknown equipment returns 404" 404 "$STATUS"

# Cleanup of the temporary item (endpoint exists in the backend, not in the frozen contract)
[ -n "$EQID" ] && call DELETE "/api/equipment/$EQID"
ROLE="Student"

echo
echo "-- Workflow A: discover & request --"
call POST /api/reservations "{\"equipment_id\":1,\"requester_name\":\"Smoke Tester\",\"requester_role\":\"Student\",\"start_time\":\"$START\",\"end_time\":\"$END\"}"
check "Create reservation" 201 "$STATUS"
check_contains "New reservation is Pending Approval" 'Pending Approval' "$BODY"
RES1=$(get_id)

call POST /api/reservations "{\"equipment_id\":1,\"requester_name\":\"Smoke Tester 2\",\"start_time\":\"$OVER_START\",\"end_time\":\"$OVER_END\"}"
check "Overlapping booking rejected (conflict)" 409 "$STATUS"

call POST /api/reservations "{\"equipment_id\":3,\"requester_name\":\"Smoke Tester\",\"start_time\":\"$OTHER_START\",\"end_time\":\"$OTHER_END\"}"
check "Booking equipment Under Maintenance rejected" 409 "$STATUS"

call POST /api/reservations "{\"equipment_id\":1,\"requester_name\":\"Smoke Tester\",\"start_time\":\"$END\",\"end_time\":\"$START\"}"
check "End before start rejected" 400 "$STATUS"

call POST /api/reservations "{\"equipment_id\":1}"
check "Missing fields rejected" 400 "$STATUS"

echo
echo "-- Workflow B: review --"
ROLE="Lab Engineer"
if [ -n "$RES1" ]; then
  call PATCH "/api/reservations/$RES1/approve"
  check "Approve reservation" 200 "$STATUS"
  check_contains "Status is Approved" '"status":"Approved"' "$BODY"

  call PATCH "/api/reservations/$RES1/approve"
  check "Approving twice is rejected" 409 "$STATUS"

  call PATCH "/api/reservations/$RES1/cancel"
  check "Cancel approved reservation" 200 "$STATUS"
else
  echo "FAIL: could not read reservation id, skipping approve/cancel"
  fail=$((fail + 1))
fi

call POST /api/reservations "{\"equipment_id\":1,\"requester_name\":\"Smoke Tester\",\"start_time\":\"$OTHER_START\",\"end_time\":\"$OTHER_END\"}"
check "Create second reservation" 201 "$STATUS"
RES2=$(get_id)
if [ -n "$RES2" ]; then
  call PATCH "/api/reservations/$RES2/reject"
  check "Reject reservation" 200 "$STATUS"
fi

ROLE="Student"
call GET /api/reservations
check "GET /api/reservations" 200 "$STATUS"
ROLE="Lab Engineer"

echo
echo "-- Audit log --"
call GET "/api/audit-logs?action=RESERVATION_CREATED"
check "GET /api/audit-logs" 200 "$STATUS"
check_contains "Audit event RESERVATION_CREATED recorded" 'RESERVATION_CREATED' "$BODY"

if [ "$RUN_S3" = "1" ]; then
  echo
  echo "-- S3 manual upload & presigned URL (needs bucket + LabRole) --"
  TMP_PDF=$(mktemp 2>/dev/null || echo "./smoke_manual.pdf")
  printf '%%PDF-1.1\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%%%EOF\n' > "$TMP_PDF"

  resp=$(curl -s -w '\n%{http_code}' -X POST "$BASE_URL/api/equipment/1/manual" -F "manual=@$TMP_PDF;type=application/pdf")
  STATUS=$(printf '%s' "$resp" | tail -n1)
  BODY=$(printf '%s' "$resp" | sed '$d')
  check "Upload manual to S3" 200 "$STATUS"
  rm -f "$TMP_PDF"

  call GET /api/equipment/1/manual
  check "Get presigned URL" 200 "$STATUS"
  check_contains "URL is a signed S3 link" 'X-Amz-Signature' "$BODY"

  call GET "/api/audit-logs?action=MANUAL_ACCESSED"
  check_contains "Audit event MANUAL_ACCESSED recorded" 'MANUAL_ACCESSED' "$BODY"
else
  echo
  echo "-- S3 tests skipped (RUN_S3=0) --"
fi

echo
echo "================================"
echo "Passed: $pass   Failed: $fail"
[ "$fail" -eq 0 ]
