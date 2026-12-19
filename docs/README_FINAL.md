# CloudLab Reserve

Smart Campus Lab & Equipment Booking System - CSE363 Cloud Computing, Alamein International University.

A web application where students discover lab equipment, request a time slot, and retrieve equipment manuals; lab engineers review requests and manage equipment. It runs as a multi-container Docker Compose stack on a single AWS EC2 instance.

> Lines marked **TODO** need input from the named team member before submission. Delete this note when none are left.

## Overview

- **Workflow A (Discover & Request):** search equipment, pick a slot, submit a request (status `Pending Approval`). Overlapping bookings for the same equipment are rejected.
- **Workflow B (Review & Retrieve):** a lab engineer approves or rejects; the student sees the status and gets a short-lived presigned S3 link to the manual. Decisions and document access are written to an audit log.
- Reservation states: `Pending Approval` -> `Approved` / `Rejected`; an eligible request can be `Cancelled`.

## Architecture

![Architecture](docs/architecture/architecture.png)

- **Frontend:** React (Vite) served by Nginx, which also proxies `/api` to the backend.
- **Backend:** Node.js 20 + Express REST API.
- **Database:** PostgreSQL 16 (Alpine). Its port is never published; it is reachable only on the Compose network.
- **AWS:** custom VPC (public subnet with Internet Gateway, private subnet with no route to it), one Linux EC2 instance, separate EBS volume for DB data, private S3 bucket (Block Public Access + Versioning) for manuals, LabInstanceProfile (LabRole) instead of access keys.
- Full details, API contracts and design decisions: `docs/architecture/` and the final report in `docs/report/`.

## Repository structure

```
app/backend/     Node.js API
app/frontend/    React app + Nginx config
compose.yaml     App stack (TODO Hussein: confirm final file name and location)
.env.example     Environment variable template (no secrets)
infra/           EC2, VPC and security-group documentation (TODO A. El-Kady)
scripts/         AWS CLI commands and reusable automation script (TODO Sara)
tests/           Test plan (T1-T8) and API smoke test
docs/            Architecture, evidence, report, AI declaration
CONTRIBUTIONS.md Individual contribution log
```

## Prerequisites

- Docker Desktop (or Docker Engine) with Docker Compose v2
- Git and a Bash shell (Git Bash on Windows) to run `tests/smoke_test.sh`
- For AWS deployment: AWS Academy Learner Lab access (region us-east-1 or us-west-2) and an SSH key pair for the EC2 instance

## Local startup

```bash
git clone https://github.com/Farida-Hany7/Cloudlab-Reserve.git
cd Cloudlab-Reserve
cp .env.example .env        # then edit .env and set DB_PASSWORD
docker compose up -d --build
docker compose ps           # wait until the services are healthy
```

Open `http://localhost` (TODO Hussein: confirm the published port; the first MVP used 3000).
Check the API: `curl http://localhost/api/health` should return `"database":"connected"`.

Without an S3 bucket the manual upload is unavailable (the API answers 503); everything else works locally.
Stop the stack with `docker compose down` (add `-v` only if you want to delete a Docker-managed volume).

## Configuration

All settings come from `.env` (see `.env.example`): database name, user and password, S3 bucket name, AWS region and the presigned URL expiry. Never commit `.env`, keys or credentials.

## AWS deployment

TODO A. El-Kady / Hussein / Ekram: replace this outline with the exact commands used.

1. **Network (A. El-Kady):** create the custom VPC (10.0.0.0/16), public and private subnets, Internet Gateway and route tables; the private subnet has no route to the IGW.
2. **EC2 (A. El-Kady):** launch a Linux instance in the public subnet. Record AMI, instance type, Region/AZ. Security group: only the application port(s) and SSH from authorized IPs; no rule for the database port.
3. **Bootstrap (A. El-Kady):** install Docker and Docker Compose, clone this repository.
4. **IAM (Ekram):** attach the LabInstanceProfile (LabRole) to the instance. No access keys on the server.
5. **S3 (Ekram):** create a private bucket with Block Public Access and Versioning; set `S3_BUCKET_NAME` in `.env`.
6. **EBS (Ekram):** create, attach, format and mount a separate volume; point the database data directory to the mount.
7. **Start (Hussein):** `cp .env.example .env`, edit it, then `docker compose up -d --build`.
8. **Verify:** `BASE_URL=http://<EC2-PUBLIC-IP> bash tests/smoke_test.sh`

After every EC2 stop/start the public IP changes: record the new address before testing or demonstrating.

## Testing

- Test plan with goal, steps, expected output, actual result, pass/fail, date and evidence for T1-T8: `tests/TEST_PLAN.md`
- Evidence files: `docs/evidence/T0/` ... `docs/evidence/T8/`
- API smoke test (Workflows A and B, conflict handling, audit log, S3 manual access):

```bash
BASE_URL=http://<host> bash tests/smoke_test.sh          # add RUN_S3=0 to skip the S3 steps
```

## Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| `docker compose up` fails with a path "not found" | Build paths in the compose file do not match the repo layout; use `./app/backend` and `./app/frontend` |
| Port 80 already in use | Another program uses it; stop it or change the published port in the compose file |
| Smoke test prints `got 000` | Nothing is listening at `BASE_URL`; run `docker compose ps` and check the address |
| Database container unhealthy on Windows | Bind-mount permission problem; check `docker compose logs db` and tell Hussein |
| Manual upload returns 503 | `S3_BUCKET_NAME` is not set or the instance has no LabRole attached |
| Presigned link stops working | Links signed with lab credentials expire; generate a new one with a short expiry before the demo |
| Site unreachable after restarting EC2 | The public IP changed; use the new address |
| App container stopped or unhealthy | `docker compose ps -a`, `docker compose logs --tail=50 <service>`, then `docker compose up -d` |

## Teardown

TODO Sara: replace with the tested cleanup checklist. Typical order to avoid hidden charges:

1. `docker compose down` on the instance.
2. Delete EBS snapshots, then detach and delete the data volume.
3. Empty the S3 bucket **including all object versions**, then delete the bucket.
4. Terminate the EC2 instance; release any Elastic IP.
5. Delete the Internet Gateway (detach first), subnets, route tables, security groups, then the VPC.
6. Check the Learner Lab credit and the EC2, EBS and S3 consoles to confirm nothing is left.

## Team

| Name | ID | Role |
|---|---|---|
| Abdelrahman Ahmed Sayed | 23101871 | Solution Architect / Researcher |
| Abdullrahman Alkady | 23101418 | AWS Compute & Networking |
| Ekram Wael | 23101865 | Identity & Storage |
| Hessein Ahmed Nassar | 22100597 | Docker & Deployment |
| Sara Saeed Yousuf Saleh | 22100159 | Automation & Cost |
| Farida Hany Mohamed | 22100342 | Testing & Documentation |

Individual contributions: `CONTRIBUTIONS.md` and the Git history.

## AI assistance

Generative-AI assistance is declared and verified in `docs/AI_DECLARATION.md`.
