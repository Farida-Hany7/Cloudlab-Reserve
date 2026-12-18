#!/usr/bin/env bash
# Controlled backend failure; never removes containers, volumes or data.
set -Eeuo pipefail

usage() {
  cat <<'HELP'
Usage: bash scripts/t8_recovery.sh --confirm-stop [--compose-file FILE] [--base-url URL] [--output-dir DIR]
Run ONLY on a deployed test/lab stack after coordinating with the team.
Supports backend/frontend (repo docker-compose.yml) and app/web (Hussein's compose.yaml).
Stops only backend; records HTTP, ps, stats and logs; starts backend and verifies recovery.
HELP
}
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
compose_file="" base="" out="" confirm=0
while (($#)); do
  case "$1" in
    --confirm-stop) confirm=1; shift;;
    --compose-file|--base-url|--output-dir)
      (($# >= 2)) && [[ "$2" != --* ]] || die "Missing value for $1"
      case "$1" in --compose-file) compose_file=$2;; --base-url) base=$2;; --output-dir) out=$2;; esac
      shift 2;;
    -h|--help) usage; exit 0;;
    *) die "Unknown option: $1";;
  esac
done
((confirm == 1)) || die 'Refusing to stop any container without --confirm-stop.'
command -v docker >/dev/null || die 'Docker is not installed.'
command -v curl >/dev/null || die 'curl is required.'
command -v python3 >/dev/null || die 'Python 3 is required.'
if [[ -z "$compose_file" ]]; then
  for name in compose.yaml compose.yml docker-compose.yaml docker-compose.yml; do
    if [[ -f "$root/$name" ]]; then compose_file="$root/$name"; break; fi
  done
fi
[[ -f "$compose_file" ]] || die 'Compose file not found; supply --compose-file.'
compose_file=$(cd "$(dirname "$compose_file")" && printf '%s/%s' "$PWD" "$(basename "$compose_file")")
compose=(docker compose --project-directory "$(dirname "$compose_file")" -f "$compose_file")
services=$("${compose[@]}" config --services) || die 'Cannot read Compose services.'
if grep -qx backend <<< "$services" && grep -qx frontend <<< "$services"; then
  backend=backend; frontend=frontend
elif grep -qx app <<< "$services" && grep -qx web <<< "$services"; then
  backend=app; frontend=web
else
  die 'Unknown service names; expected backend/frontend or app/web.'
fi
if [[ -z "$base" ]]; then
  port_line=$("${compose[@]}" port "$frontend" 80) || die 'Cannot identify published frontend port.'
  port=${port_line##*:}
  [[ "$port" =~ ^[0-9]+$ ]] || die 'Invalid frontend port; specify --base-url.'
  base="http://127.0.0.1:$port"
fi
# Avoid sending requests to an unrelated remote service during fault injection.
[[ "$base" =~ ^http://(127\.0\.0\.1|localhost)(:[0-9]+)?/?$ ]] || die 'Use the local published frontend URL, e.g. http://127.0.0.1:80.'
base=${base%/}
stamp=$(date -u +%Y%m%dT%H%M%SZ)
out=${out:-"$root/docs/evidence/T8/runs/$stamp-$$"}
mkdir -p "$out"
summary="$out/summary.txt"
[[ ! -e "$summary" ]] || die "Output directory already contains a run: $out"
printf 'CloudLab Reserve | T8 controlled backend failure\nUTC: %s\nCompose: %s\nBackend: %s\nFrontend: %s\nHealth endpoint: %s/api/health\n' "$stamp" "$compose_file" "$backend" "$frontend" "$base" > "$summary"

say() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" | tee -a "$summary"; }
health() {
  local phase=$1
  status=$(curl -sS --connect-timeout 3 --max-time 8 -o "$out/$phase.health.json" -w '%{http_code}' "$base/api/health" 2>"$out/$phase.curl.stderr.txt") || status=000
  printf '%s\n' "$status" > "$out/$phase.http.txt"
}
healthy() {
  [[ "$status" == 200 ]] && python3 - "$out/$1.health.json" <<'PY'
import json, sys
try:
    data=json.load(open(sys.argv[1]))
    assert data.get("status") == "ok" and data.get("database") == "connected"
except (OSError, ValueError, AssertionError, AttributeError):
    raise SystemExit(1)
PY
}
capture() {
  local phase=$1 ids
  "${compose[@]}" ps -a > "$out/$phase.ps.txt"
  "${compose[@]}" logs --no-color --tail 80 "$backend" "$frontend" > "$out/$phase.logs.txt" 2>&1
  ids=$("${compose[@]}" ps -q --status running)
  [[ -n "$ids" ]] || { say "FAIL: no running project containers at $phase."; return 1; }
  mapfile -t running <<< "$ids"
  docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}\t{{.BlockIO}}' "${running[@]}" > "$out/$phase.stats.txt"
}
needs_restore=0
restore_on_exit() {
  local rc=$?
  trap - EXIT
  if ((needs_restore)); then
    say 'Emergency restoration: starting backend.'
    if "${compose[@]}" start "$backend" >> "$out/restore.txt" 2>&1; then
      say 'Emergency start submitted; manually verify /api/health.'
    else
      say "WARNING: automatic start failed. Run docker compose -f '$compose_file' start $backend."
      rc=1
    fi
  fi
  if ((rc != 0)); then say "RESULT: T8 FAILED or incomplete (exit $rc)."; fi
  exit "$rc"
}
trap restore_on_exit EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

health before
healthy before || die "Baseline API not healthy (HTTP $status); no container stopped."
say 'Baseline: HTTP 200, API and DB healthy.'
capture before
needs_restore=1
"${compose[@]}" stop "$backend" > "$out/stop.txt" 2>&1
say "Stopped $backend; diagnosing through frontend."
capture during
# Confirm the backend is stopped and the proxy reports an upstream failure.
id=$("${compose[@]}" ps -a -q "$backend")
[[ -n "$id" ]] || die 'Backend container cannot be located.'
state=$(docker inspect --format '{{.State.Status}}' "$id")
printf '%s\n' "$state" > "$out/during.backend-state.txt"
[[ "$state" == exited ]] || die "Backend is not in exited state: $state."
health during
case "$status" in 502|503|504) say "Failure reproduced: HTTP $status, backend exited.";; *) die "Expected proxy upstream failure, got HTTP $status.";; esac

"${compose[@]}" start "$backend" > "$out/restore.txt" 2>&1
say 'Backend start submitted; waiting for database-connected API.'
for ((attempt=1; attempt<=30; attempt++)); do
  health after
  if healthy after; then
    needs_restore=0
    capture after
    say 'Recovery: HTTP 200, API and DB healthy.'
    say 'RESULT: T8 PASS (controlled stop, diagnosis, restart, health verified).'
    printf 'Evidence: %s\n' "$out"
    exit 0
  fi
  sleep 3
done
die "Backend did not become healthy within the retry window (last HTTP $status)."
