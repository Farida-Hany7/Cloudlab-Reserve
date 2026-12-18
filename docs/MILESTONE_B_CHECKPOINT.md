# Milestone B - Technical Checkpoint (Week 13)

The handout asks the team to present: a working **local multi-container system**, the **initial Dockerfile and Compose file**, **evidence of EC2/VPC setup**, a **small vertical slice** (a request reaches the app and data is created or retrieved), and the **remaining access restrictions and technical risks**.
Milestones A and B are required checkpoints and are not graded separately.

## 1. Checkpoint checklist

| Requirement | Evidence | Owner | Status |
|---|---|---|---|
| Working local multi-container system | `docker compose up -d --build`, `docker compose ps` showing healthy services | Hussein | Needs a fix: `docker-compose.yml` on `main` points to `./backend` and `./frontend`, but the code is in `app/` |
| Initial Dockerfile(s) | `app/backend/Dockerfile`, `app/frontend/Dockerfile` | Hussein | In repo (Hussein's improved version not merged yet) |
| Initial Compose file | `docker-compose.yml` (handout names it `compose.yaml`) | Hussein | In repo; rename and update paths |
| Vertical slice | Smoke test run: create/approve reservation, audit log | Farida | Local run passed 23/23 (`docs/evidence/T0/`) |
| EC2 setup evidence | EC2 details, AMI, instance type, security group screenshots | A. El-Kady | Pending |
| VPC setup evidence | VPC, subnets, route tables, Internet Gateway screenshots | A. El-Kady | Pending |
| Remaining restrictions and risks | Section 2 below | Farida (all contribute) | Draft |

## 2. Remaining access restrictions and technical risks

| # | Risk or restriction | Impact | Mitigation / alternative | Owner |
|---|---|---|---|---|
| 1 | IAM user/role/policy creation is restricted in the Learner Lab | Cannot create custom least-privilege roles | Attach LabInstanceProfile (LabRole), document its policy, build the IAM matrix on it, show `aws iam create-user` denied | Ekram |
| 2 | Sessions last up to 4 hours; EC2 stops when the session ends | App unreachable between sessions | Keep code and scripts in Git, script the deployment, restart and redeploy steps in README | Hussein / Sara |
| 3 | EC2 public IP changes after stop/start | Old URLs and tests break | Record the new IP before each demo; Elastic IP only with instructor approval | A. El-Kady |
| 4 | Presigned URLs signed with lab credentials expire when the session ends | Manual download fails during the demo | Generate the URL shortly before the demo with a short expiry | Ekram |
| 5 | Snapshot restore or CloudWatch may be blocked | T5 or metrics evidence incomplete | Show the exact error and submit an instructor-approved alternative; use `docker stats`, `docker ps`, logs and EC2 status checks | Ekram / Sara |
| 6 | Credit limit and chargeable resources (public IPv4, snapshots, data transfer) | Budget exhausted | Monitor lab credit, AWS Pricing Calculator table, tested cleanup checklist, no paid services without approval | Sara |
| 7 | `docker-compose.yml` build paths do not match the repo layout | Stack does not build from a fresh clone | Update paths to `./app/backend` and `./app/frontend`; keep one agreed layout | Hussein |
| 8 | Hussein's improved Docker setup is not merged into `main` | Bug in manual upload (`id` is undefined in `app/backend/routes/equipment.js`) remains | Merge his version and re-run the smoke test with `RUN_S3=1` | Hussein / Abdelrahman |
| 9 | No server-side role enforcement (`X-User-Role` can be spoofed) | Any caller can use admin endpoints | Accepted MVP limitation; document it in the report | Abdelrahman |
| 10 | API contract and backend differ (search filters, `POST` for approve) | Contract-based tests may fail | Align the contract or the backend before Milestone C | Abdelrahman |
| 11 | S3 bucket names are globally unique | Default bucket name may be taken | Choose a unique name and set `S3_BUCKET_NAME` in `.env` | Ekram |
| 12 | Postgres bind mount on a Windows host may fail with permission errors | Local run problems for some teammates | Report logs to Hussein; the EC2 (Linux) deployment is unaffected | Hussein |
| 13 | Private key (`keypair.pem`) and `.env` must never be committed | Credential exposure | `.gitignore` covers `*.pem` and `.env`; share keys privately; rotate the key if it was ever pushed | Everyone |
| 14 | Repository must be accessible to the teaching team at submission | Submission could not be marked | If the repo is Private, add the instructor/TAs as collaborators | Farida |
