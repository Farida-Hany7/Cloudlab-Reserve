# T8 — Controlled backend failure and recovery
Owner: Sara · Issue #9

**Preconditions:** deployed and healthy Compose app, team approves temporary outage; run on the EC2 host. No database deletion.

1. Check the deployed Compose file and frontend port. From the repository root:
   ```bash
   bash scripts/t8_recovery.sh --confirm-stop
   ```
   For Hussein's alternate project layout, supply the actual path:
   ```bash
   bash scripts/t8_recovery.sh --compose-file /path/to/project/compose.yaml --confirm-stop
   ```
   The script detects backend/frontend or app/web and the published frontend port. If both Compose files are present, explicitly choose the deployed one.
2. Baseline: /api/health returns HTTP 200 with status ok and database connected.
3. Failure: stop only backend, verify exited container and HTTP 502/503/504 from Nginx.
4. Diagnosis: use project-only docker compose ps, docker stats --no-stream and backend/frontend logs. Database and frontend remain running.
5. Recovery: start backend; wait until API returns HTTP 200 and database connected. Collect before/during/after state, logs, stats and HTTP files.
6. After recovery, rerun Farida's smoke test against the actual local frontend port, e.g. `BASE_URL=http://127.0.0.1:80 bash tests/smoke_test.sh` (use :3000 if deployed there). It creates/updates test records, so run only on the approved lab stack. Keep the resulting PASS/FAIL output; report any failures rather than asserting T8 passed end to end.
7. Capture restart policy and health check for the backend, e.g. `docker inspect --format '{{.Name}} restart={{.HostConfig.RestartPolicy.Name}} health={{json .Config.Healthcheck}}' "$(docker compose ps -q backend)"` (substitute `app` for the alternate layout). Review and save actual output, including summary.txt and terminal screenshots; redact sensitive log content before sharing or committing.

**Acceptance:** healthy → backend exited, proxy failure → healthy again, with before/during/after evidence, successful follow-up smoke test, and visible restart policy/health check. If baseline failed, no fault is injected; if later steps fail, the script attempts emergency restoration. If needed, manually run `docker compose -f /path/to/compose.yaml start BACKEND_SERVICE` and verify health.

**Live status:** NOT RUN — pending team deployment and permission to interrupt backend. Mock results must not be presented as live Docker evidence.
