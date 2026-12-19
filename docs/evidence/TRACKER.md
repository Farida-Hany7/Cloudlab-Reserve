# Evidence Tracker - Milestone C

Owner: Farida. Every member saves evidence in the folder shown, using clear file names (for example `T3_after_rebuild.png`).
Use only non-sensitive outputs: no keys, tokens, passwords or `.env` contents in screenshots.
**Internal deadline for evidence:** ____ (set it at least one day before the Canvas deadline).

Status values: `TODO` / `Received` / `Checked` (Farida confirmed it shows the expected result).

## 1. Test evidence (T0-T8)

| Test | Owner | Folder | Evidence needed | Status |
|---|---|---|---|---|
| T0 Smoke test | Farida | docs/evidence/T0/ | Output on EC2 with `RUN_S3=1` (local run already saved) | Local done, EC2 TODO |
| T1 Reachability | Hussein | docs/evidence/T1/ | Browser screenshots with the EC2 address visible; workflow completed (request, approve, view) | TODO |
| T2 Container cooperation | Hussein | docs/evidence/T2/ | `docker compose ps` (healthy), logs, health status, `/api/health` showing DB connected, DB port not published | TODO |
| T3 Persistence | Hussein | docs/evidence/T3/ | Record before and after `docker compose down` / `up`; EBS mount (`df -h`); EC2 stop/start check if feasible | TODO |
| T4 Storage protection | Ekram | docs/evidence/T4/ | Versioning enabled, Block Public Access, two versions of one key, presigned URL works, unsigned URL denied | TODO |
| T5 Recovery | Ekram | docs/evidence/T5/ | Snapshot ID/state, restored volume, marker record visible (or error + approved alternative) | TODO |
| T6 Security: network | A. El-Kady | docs/evidence/T6/ | 1 allowed + 2 blocked paths with command, expected, actual; Security Group rules | TODO |
| T6 Security: IAM | Ekram | docs/evidence/T6/ | `sts get-caller-identity`, allowed S3 action, `iam create-user` AccessDenied | TODO |
| T7 Automation | Sara | docs/evidence/T7/ | 3 CLI operations on 2 services, script success run, script error run, no-credentials grep | TODO |
| T8 Operational failure | Sara | docs/evidence/T8/ | `docker stats`, stop, diagnosis (logs), recovery, smoke test after recovery | TODO |

## 2. Other deliverables

| Deliverable | Owner | Where | Status |
|---|---|---|---|
| Final architecture diagram (users, EC2, VPC/subnets, SGs, IAM, EBS, S3, data flows) | Abdelrahman | docs/architecture/ | Draft in repo; confirm ports (80/443 vs 3000) |
| 3 design decisions (record format, one measured) | Abdelrahman | docs/report/ | TODO |
| EC2 documentation: AMI, instance type, Region/AZ, rationale, bootstrap, SG rules | A. El-Kady | infra/ | TODO |
| VPC documentation: CIDRs, route tables, IGW, traffic path | A. El-Kady | infra/ | TODO |
| Network cleanup verification | A. El-Kady | docs/ | TODO |
| IAM permission matrix + LabRole policy analysis | Ekram | docs/ | TODO |
| EBS mount point and bind mount documentation | Ekram | docs/ | TODO |
| Dockerfile(s), compose.yaml, .dockerignore, .env.example | Hussein | repo root / app/ | In repo; merge Hussein's version |
| Two image/runtime improvements + one measured comparison | Hussein | docs/evidence/ | TODO |
| Reusable AWS CLI script | Sara | scripts/ | TODO |
| Cost table (AWS Pricing Calculator, assumptions, region) | Sara | docs/report/ | TODO |
| Tested cleanup checklist | Sara | README / docs/ | TODO |
| Individual contribution log with commit links | Everyone | CONTRIBUTIONS.md | Started |
| AI-assistance declaration (each member adds their own rows) | Everyone | docs/AI_DECLARATION.md | Started |
| Final report (5-10 pages) | Farida | docs/report/ | Template ready |
| Final README | Farida | README.md | Draft ready (README_FINAL.md) |
| Slides + demo plan | Farida | docs/ | Plan ready (DEMO_PLAN.md) |
