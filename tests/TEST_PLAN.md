# CloudLab Reserve - Test Plan (T1-T8)

> **Before submitting:** confirm the official wording of T1, T2 and T6 against the course handout.
> The team plan splits T1-T3 as one persistence scenario and lists "T6" twice (Network and IAM).
> If the handout numbers them differently, only the ID/Objective columns below need renaming.

**Environment:** EC2 t3.micro (Docker Compose: web + app + db), EBS volume mounted for DB data, private S3 bucket, LabRole.
**Base URL:** `http://<EC2-PUBLIC-IP>` (the IP changes after every EC2 restart - record it before each run).
**Evidence rule:** every test saves a screenshot and/or log in `docs/evidence/Tx/` and the table below is updated (Status, Date, Tester).

## Summary

| ID | Objective | Owner | Evidence folder | Status |
|---|---|---|---|---|
| T0 | API smoke test (all endpoints, pre-check) | Farida | docs/evidence/T0/ | TODO |
| T1 | Create persistent data through the API | Hussein | docs/evidence/T1/ | TODO |
| T2 | Delete and recreate the containers | Hussein | docs/evidence/T2/ | TODO |
| T3 | Data persists after container rebuild | Hussein | docs/evidence/T3/ | TODO |
| T4 | S3 Versioning (two versions of one manual) | Ekram | docs/evidence/T4/ | TODO |
| T5 | EBS Snapshot and Restore | Ekram | docs/evidence/T5/ | TODO |
| T6a | Network security: 1 allowed + 2 blocked | A. El-Kady | docs/evidence/T6a/ | TODO |
| T6b | IAM denied action (`aws iam create-user`) | Ekram | docs/evidence/T6b/ | TODO |
| T7 | Reusable automation script | Sara | docs/evidence/T7/ | TODO |
| T8 | Failure and recovery of a container | Sara | docs/evidence/T8/ | TODO |

---

## T0 - API smoke test (owner: Farida)
**Objective:** confirm Workflows A and B work before and after every deployment.
**Steps:**
1. `BASE_URL=http://<EC2-IP> RUN_S3=0 bash tests/smoke_test.sh` (use `RUN_S3=1` once the bucket exists).
2. Save the terminal output.

**Expected:** `Failed: 0`. Covers health, equipment CRUD, overlap rejection (409), maintenance rejection (409), approve/reject/cancel, audit log, and (with S3) manual upload + presigned URL.
**Evidence:** screenshot of the final "Passed / Failed" lines.

## T1 - Create persistent data (owner: Hussein)
**Objective:** create known data that must survive later steps.
**Steps:**
1. `docker compose up -d --build` and open the site.
2. Create a reservation (this also creates an audit-log entry):
   ```bash
   curl -X POST http://<EC2-IP>/api/reservations -H "Content-Type: application/json" \
     -d '{"equipment_id":1,"requester_name":"T1 Persist","start_time":"2031-01-10T09:00:00","end_time":"2031-01-10T10:00:00"}'
   ```
3. Note the returned `id`, then run `curl http://<EC2-IP>/api/reservations`.

**Expected:** `201`, status `Pending Approval`, record visible in the list.
**Evidence:** command output + `docker compose ps`.

## T2 - Delete and recreate containers (owner: Hussein)
**Objective:** destroy the containers without touching the data volume.
**Steps:**
1. `docker compose down` (do NOT use `-v`).
2. `docker compose ps` shows nothing running.
3. `docker compose up -d --build`.

**Expected:** all services come back healthy (`docker compose ps` shows `healthy`).
**Evidence:** `docker compose ps` before/after, plus `docker ps -a` showing new container IDs.

## T3 - Persistence after rebuild (owner: Hussein)
**Objective:** prove the DB data lives outside the container (EBS bind mount).
**Steps:**
1. `curl http://<EC2-IP>/api/reservations` and look for the T1 record.
2. `curl "http://<EC2-IP>/api/audit-logs?action=RESERVATION_CREATED"`.
3. `df -h /mnt/ebs` (or the configured `DB_DATA_DIR`) to show the data is on the EBS volume.

**Expected:** the "T1 Persist" reservation and its audit entry are still there; the DB files are on the EBS mount.
**Evidence:** output of the three commands.

## T4 - S3 Versioning (owner: Ekram)
**Objective:** show that overwriting a manual keeps the old version.
**Steps:**
1. `aws s3api get-bucket-versioning --bucket <BUCKET>` -> `Enabled`.
2. Upload a manual through the app: `curl -X POST http://<EC2-IP>/api/equipment/1/manual -F "manual=@manual_v1.pdf;type=application/pdf"`.
3. Upload a **different** file to the same key (e.g. with `aws s3 cp` to that key) so the key has two versions.
4. `aws s3api list-object-versions --bucket <BUCKET> --prefix manuals/`.
5. `aws s3api get-public-access-block --bucket <BUCKET>` -> all four settings `true`.

**Expected:** two `VersionId`s for the same key; Block Public Access fully on.
**Note:** the app writes a new random key on every upload, so versions of the *same key* must be created with the CLI.
**Evidence:** CLI output screenshots.

## T5 - EBS Snapshot and Restore (owner: Ekram)
**Objective:** recover DB data from a snapshot.
**Steps:**
1. Create a marker record (a reservation named "T5 Marker") and confirm it exists.
2. `aws ec2 create-snapshot --volume-id <VOL> --description "cloudlab-t5"` and wait for `completed`.
3. Simulate loss: stop the stack, delete the marker (or detach/replace the volume).
4. `aws ec2 create-volume --snapshot-id <SNAP> --availability-zone <AZ>`, attach, mount, point `DB_DATA_DIR` to it, start the stack.
5. Check the marker record.

**Expected:** the marker is present again after the restore.
**Evidence:** snapshot ID/state, new volume ID, API output showing the marker.

## T6a - Network security: 1 allowed + 2 blocked (owner: A. El-Kady)
**Objective:** show the Security Group allows only what the architecture says.
**Steps (run from a machine outside the VPC):**
1. **Allowed:** `curl -I http://<EC2-IP>/` -> `200`.
2. **Blocked 1:** `curl --max-time 5 http://<EC2-IP>:5000/api/health` (backend port) -> timeout/refused.
3. **Blocked 2:** `nc -vz -w 5 <EC2-IP> 5432` (database port) -> timeout/refused.
4. Show the Security Group inbound rules and `docker compose ps` (no published 5000/5432).

**Expected:** only 80/443 (and SSH from authorized IPs) reachable; backend and DB unreachable from outside.
**Evidence:** terminal output + Security Group screenshot.

## T6b - IAM denied action (owner: Ekram)
**Objective:** show LabRole is limited.
**Steps (on the EC2 instance):**
1. Allowed: `aws s3 ls s3://<BUCKET>` -> works.
2. Denied: `aws iam create-user --user-name t6-test` -> `AccessDenied`.
3. `aws sts get-caller-identity` shows the assumed LabRole (no access keys configured).

**Expected:** S3 works, IAM write is denied, no hard-coded credentials.
**Evidence:** command output.

## T7 - Reusable automation script (owner: Sara)
**Objective:** the script performs AWS CLI operations without hard-coded credentials and handles errors.
**Steps:**
1. Run the script normally (success path) and save output.
2. Run it with a deliberate error (wrong bucket/instance id) and save output.
3. `grep -rniE "AKIA|aws_secret|password=" scripts/` returns nothing.

**Expected:** clear success output; readable error message and non-zero exit code on failure; no secrets in the repo.
**Evidence:** both outputs + the grep result.

## T8 - Failure and recovery (owner: Sara)
**Objective:** stop a container, diagnose it, and recover.
**Steps:**
1. `docker stats --no-stream` (baseline).
2. `docker stop <app-container>`; run `curl -I http://<EC2-IP>/api/health` -> `502`.
3. Diagnose: `docker compose ps`, `docker compose logs --tail=50 app`.
4. Recover: `docker compose up -d` (or `docker start <app-container>`).
5. Re-run `bash tests/smoke_test.sh`.

**Expected:** `502` while stopped, healthy again after recovery, smoke test passes, restart policy/health check visible.
**Evidence:** docker stats, logs, and before/after outputs.

---

## Known gaps found during QA (report to Abdelrahman)
1. The contract says `GET /api/equipment` supports search/category/status filters. The backend ignores query parameters and always returns all items.
2. The contract lists `PATCH / POST` for approve/reject/cancel. The backend implements `PATCH` only.
3. Roles are not enforced server-side: `X-User-Role` is only used for the audit actor, and any caller can use admin endpoints. Acceptable for the MVP; document it as a limitation in the report.
