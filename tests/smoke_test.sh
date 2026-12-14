#!/usr/bin/env bash
# Usage: BASE_URL=http://<ec2-ip> bash tests/smoke_test.sh
# NOTE: endpoints are placeholders until the API contract is frozen.
BASE_URL="${BASE_URL:-http://localhost:8000}"
pass=0; fail=0

check() {
  if [ "$2" = "$3" ]; then echo "PASS: $1"; pass=$((pass+1))
  else echo "FAIL: $1 (expected $2, got $3)"; fail=$((fail+1)); fi
}

s=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/equipment")
check "GET /equipment" 200 "$s"

s=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/reservations" \
  -H "Content-Type: application/json" \
  -d '{"equipment_id":1,"start":"2026-12-20T10:00","end":"2026-12-20T11:00"}')
check "POST /reservations" 201 "$s"

s=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE_URL/reservations" \
  -H "Content-Type: application/json" \
  -d '{"equipment_id":1,"start":"2026-12-20T10:30","end":"2026-12-20T11:30"}')
check "Conflict rejected" 409 "$s"

s=$(curl -s -o /dev/null -w "%{http_code}" -X PATCH "$BASE_URL/reservations/1" \
  -H "Content-Type: application/json" -d '{"status":"Approved"}')
check "Approve reservation" 200 "$s"

s=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/equipment/1/manual-url")
check "Presigned URL" 200 "$s"

echo "Passed: $pass  Failed: $fail"
[ "$fail" -eq 0 ]
