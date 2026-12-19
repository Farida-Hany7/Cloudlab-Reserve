# CloudLab Reserve — Technical Report

**Project Title:** CloudLab Reserve — Cloud-Hosted Laboratory Equipment Reservation System  
**Course:** CSE363 — Cloud Computing  
**Date:** December 19, 2026  
**Repository:** [https://github.com/Farida-Hany7/Cloudlab-Reserve](https://github.com/Farida-Hany7/Cloudlab-Reserve)  

**Team Members:**
| Name | Student ID | Role / Focus Area |
| :--- | :--- | :--- |
| Abdullrahman Alkady | 23101814 | Live AWS EC2/Docker Deployment, EBS/S3 Integration, Troubleshooting & T6–T8 Verification |
| Farida Hany | 22100342 | Repository Management, Application Architecture, Core Integration & Final Documentation |
| Sara Saede | 22100159 | AWS CLI Automation (`aws_inventory.sh`), FinOps Cost Analysis & Teardown Plan |
| Abdelrahman Ahmed | 23101871 | Backend API Development (Node.js/Express), PostgreSQL Schema & Presigned URL Logic |
| Hussein Ahmed | 22100597 | Frontend Development (React/Nginx), Dockerization (`Dockerfile`, `compose.yaml`) & Healthchecks |
| Ekram Wael | 23101865 | VPC/Networking Design, IAM Least-Privilege Matrix, Test Plan Execution (T1–T5) & Evidence Tracking |


## 1. Introduction

University engineering and computer science laboratories often track shared hardware (oscilloscopes, microcontrollers, sensors, and lab kits) using spreadsheets or paper sign-out sheets. This leads to double-bookings, missing manuals, and no audit trail for equipment availability.

**CloudLab Reserve** is a containerized, cloud-hosted web application deployed on AWS that centralizes laboratory equipment inventory, reservations, and technical manual distribution.

### Target Users
* **Students / Researchers:** Browse available laboratory equipment, submit reservations, and download equipment manuals securely.
* **Lab Administrators:** Add new equipment items, upload PDF/image technical manuals, and manage reservation records.

### MVP Scope & Functional Requirements
* **Workflow A (Equipment & Manual Management):** Administrators create equipment entries via the web UI (`POST /api/equipment`), attach technical manuals stored privately in Amazon S3 (`POST /api/equipment/:id/manual`), and retrieve temporary download links via S3 Presigned URLs.
* **Workflow B (Catalog Browsing & Reservations):** Users query live equipment listings stored in PostgreSQL, create and view reservations, and access attached manuals without requiring AWS credentials.
* **Non-Functional Scope:** Single-host Docker Compose deployment on AWS EC2 inside a custom VPC, strict Security Group isolation, IAM Role-based authentication (`LabRole`), persistent EBS storage for PostgreSQL, and automated AWS CLI inventory verification.

---

## 2. Architecture

> ![Figure 1: AWS Architecture Diagram](../architecture/architecture.png)
  
> *Diagram showing End Users, Internet Gateway (IGW), Custom VPC (Public & Private Subnets), EC2 (`cse363-app-ec2`), Security Groups, Docker Compose Stack (`cloudlab-frontend`, `cloudlab-backend`, `cloudlab-db`), Attached EBS Volume (`/mnt/ebs-data`), IAM `LabRole`, and Private S3 Bucket.*

### Data Flow Description
1. **Client to Reverse Proxy:** Users send HTTP requests to `[http://3.91.184.110:80](http://3.91.184.110:80)`. The EC2 Security Group permits inbound TCP port `80` and forwards traffic to `cloudlab-frontend` (Nginx).
2. **Reverse Proxy to API:** Nginx serves static React assets directly and proxies `/api/*` requests over the internal Docker bridge network (`cloudlab-net`) to `cloudlab-backend` on port `5000` (not exposed to the host or public internet).
3. **API to Database:** `cloudlab-backend` executes parameterized SQL queries against `cloudlab-db` (PostgreSQL 16) on internal port `5432`. Database files are persisted on the attached 20 GiB EBS volume bind-mounted at `/mnt/ebs-data/pgdata`.
4. **API to S3 Object Storage:** When uploading or requesting manuals, `cloudlab-backend` obtains temporary credentials from the EC2 Instance Metadata Service (IMDSv2, hop limit `2`) using `LabRole`, uploads objects to the private S3 bucket, and returns 300-second Presigned URLs to the browser.

### AWS Services Used
* **Amazon EC2 (`t2.micro`):** Application host running Docker Engine and Docker Compose.
* **Amazon VPC:** Custom isolated network with public and private subnets, Internet Gateway (IGW), and explicit route tables.
* **AWS IAM (`LabRole`):** Instance profile granting scoped AWS API access without static keys.
* **Amazon EBS (`gp3`):** Dedicated 20 GiB persistent block volume + incremental EBS Snapshot backup.
* **Amazon S3:** Private, versioned object storage for equipment manuals with Block Public Access enabled.

### Network & Security Rationale
* **Public vs. Private Subnets:** The EC2 host resides in the public subnet (with a route `0.0.0.0/0 -> igw-...`) to accept external HTTP traffic. A dedicated private subnet (with no route to the IGW) is provisioned to demonstrate proper network segmentation for future multi-tier expansion (e.g., managed RDS or internal workers).
* **Why No NAT Gateway:** An AWS NAT Gateway incurs ~$32.85/month plus data processing charges, which is unnecessary under the Learner Lab budget when the MVP runs on a single public-subnet EC2 host and isolates internal tiers via Security Groups and Docker bridge networking.
* **Defense in Depth:** Ports `5000` (backend) and `5432` (PostgreSQL) are neither published on the host in `docker-compose.yml` nor permitted in the EC2 Security Group, ensuring zero direct public exposure.

---

## 3. Implementation

### 3.1 Compute (Amazon EC2)
* **Instance:** `cse363-app-ec2` (`i-0bd8c68375d410960`)
* **Region / Account:** `us-east-1` / AWS Learner Lab Account `623779114146`
* **Instance Type & Public IP:** `t2.micro` (1 vCPU, 1 GiB RAM) — Public IP `3.91.184.110`
* **Rationale:** `t2.micro` satisfies Free Tier / Learner Lab cost limits while comfortably running three lightweight Alpine-based containers once swap space is configured for frontend builds.
* **Bootstrap Steps:** Installed Docker Engine, Docker Compose plugin, and `docker-buildx` v0.19.3; formatted and mounted the 20 GiB EBS volume at `/mnt/ebs-data`; provisioned a 2 GiB swap file to prevent OOM during Vite/React builds; set IMDSv2 hop limit to `2` for container IAM access.
* **Security Group Rules:**
  * Inbound `TCP 80` (`0.0.0.0/0`): Public web access to Nginx frontend.
  * Inbound `TCP 22` (Admin IP / EC2 Instance Connect): Administrative SSH access.
  * Inbound `TCP 5000` & `TCP 5432`: **Denied** (not allowed in SG; blocked at network boundary).
  * Outbound `All Traffic`: Required for package updates, Docker pulls, and AWS S3 API calls.

![Figure 2a: EC2 Instance Summary and LabRole](../evidence/figures/Screenshot%202026-12-19%20194600.png)
![Figure 2b: EC2 Security Group Inbound Rules](../evidence/figures/Screenshot%202026-12-19%20195101.png)
![Figure 2c: CloudLab Reserve Live Web Application](../evidence/figures/Screenshot%202026-12-19%20200641.png)


### 3.2 Networking (Amazon VPC)
* Custom VPC configured with a Public Subnet (associated with a Route Table targeting the Internet Gateway for `0.0.0.0/0`) and a Private Subnet (local VPC route only; no IGW route).
* Verified externally from PowerShell (T6): HTTP port `80` returned `HTTP/1.1 200 OK`, while TCP connections to ports `5000` and `5432` timed out (`TcpTestSucceeded: False`).

![Figure 3: PowerShell T6 Network Isolation Verification](../evidence/figures/Screenshot%202026-12-19%20202455.png)

### 3.3 Identity & Access Management (IAM)
* **Instance Profile:** `arn:aws:sts::623779114146:assumed-role/LabRole/i-0bd8c68375d410960`
* **Why Roles Over Access Keys:** Static IAM access keys stored in `.env` files risk accidental Git leaks and require manual rotation. Using `LabRole` via IMDSv2 delivers short-lived, automatically rotated credentials directly to the AWS SDK. Verified via `git ls-files | grep -i -E "pem|key|\.env$"` returning zero committed secrets.

| Principal | Action | Target Resource | Expected | Observed |
| :--- | :--- | :--- | :---: | :---: |
| `LabRole` (EC2) | `sts:GetCallerIdentity` | Account `623779114146` | Allow | **Allowed** |
| `LabRole` (EC2) | `s3:ListBucket` / `s3:PutObject` | `cloudlab-reserve-manuals-036136800740` | Allow | **Allowed** |
| `LabRole` (EC2) | `iam:CreateUser` | `user/cse363-denied-test` | Deny | **AccessDenied** |

![Figure 4: EC2 IAM Instance Profile LabRole Attached](../evidence/figures/Screenshot%202026-12-19%20194600.png)


### 3.4 Block Storage (Amazon EBS)
* **Volume:** 20 GiB `gp3` (`vol-0391ba9b83b9ee1b6`) attached to `i-0bd8c68375d410960`, formatted and mounted at `/mnt/ebs-data`.
* **Database Binding:** PostgreSQL container data directory `/var/lib/postgresql/data` is bind-mounted to `/mnt/ebs-data/pgdata`.
* **Backup Snapshot:** Created point-in-time EBS Snapshot `snap-059dd16dbaaf06b68` (`cse363-ebs-backup`, 20 GiB, Status: `completed` on `2026-12-19T18:30:14Z`).
* **Storage Comparison:** Container writable layers are destroyed on `docker compose down`; Docker named volumes live on the EC2 root disk and are lost if the instance is terminated; a separate EBS volume decouples database state from both container and EC2 instance lifecycles and supports AWS-native snapshots.

![Figure 5a: EBS Volume Format and Mount at /mnt/ebs-data](../evidence/figures/Screenshot%202026-12-19%20195753.png)
![Figure 5b: PostgreSQL Data Directory on EBS and S3 Manual Listing](../evidence/figures/Screenshot%202026-12-19%20202921.png)
![Figure 5c: Completed EBS Backup Snapshot](../evidence/figures/Screenshot%202026-12-19%20203426.png)


### 3.5 Object Storage (Amazon S3)
* **Bucket:** `cloudlab-reserve-manuals-036136800740` (`us-east-1`).
* **Security & Versioning:**
  * **Block Public Access:** All four settings (`BlockPublicAcls`, `IgnorePublicAcls`, `BlockPublicPolicy`, `RestrictPublicBuckets`) verified `true`.
  * **Versioning:** Enabled (`"Status": "Enabled"`). Verified prior version retention using `version-test.txt` (`IsLatest: True` -> `big8NVO62wY4I81SQgrn3k8nuz1eIeyK`; prior version `IsLatest: False` -> `l.fRuq4y4FEg8q5zWjcPUECXMgKVMoTQ`).
  * **Presigned URLs:** Verified live upload of `manuals/equipment-15-5e2526eb-a171-48a7-97ed-b373cddba739.png` and secure download via 300-second backend-generated presigned URLs.
* **Why S3 for Manuals & EBS for DB:** PostgreSQL requires low-latency, random-access POSIX block storage (EBS), whereas equipment manuals are immutable binary blobs better suited to S3's 99.999999999% (11 nines) durability, built-in versioning, and direct presigned browser downloads that offload bandwidth from the backend.

![Figure 6: S3 Versioning Prior Version, Block Public Access, and Repo Secret Check](../evidence/figures/Screenshot%202026-12-19%20210835.png)


### 3.6 Containerization (Docker & Docker Compose)
* **Services (`docker-compose.yml`):**
  * `cloudlab-frontend` (`cloudlab-reserve-frontend`, Nginx): `0.0.0.0:80->80/tcp`, reverse-proxies `/api/` to backend.
  * `cloudlab-backend` (`cloudlab-reserve-backend`, Node.js/Express): Internal `5000/tcp`, `Up (healthy)`.
  * `cloudlab-db` (`postgres:16-alpine`): Internal `5432/tcp`, `Up (healthy)`, bind-mounted to `/mnt/ebs-data/pgdata`.
* **Networking & Configuration:** All services communicate over an isolated bridge network (`cloudlab-net`), use environment templates documented in `.env.example`, define restart policies, and enforce `depends_on` health checks so the backend waits for PostgreSQL readiness.
* **Image & Runtime Improvements:**
  1. **Alpine Base Images & Multi-Stage Frontend Build:** Used `postgres:16-alpine` and a multi-stage Node-to-Nginx build for the frontend so Node build tools are excluded from the final runtime image.
  2. **Host Swap + `docker-buildx` v0.19.3:** Added 2 GiB swap on `t2.micro` and upgraded `buildx` to stabilize frontend builds. *Measured comparison:* Without swap, Vite production bundling exhausted the 1 GiB RAM limit and stalled; with 2 GiB swap enabled, full container recreation (`docker compose down && docker compose up -d`) consistently completed to full stack readiness (`db` healthy in `5.9s`, `backend` healthy in `16.7s`, `frontend` started in `16.9s`).

![Figure 7: Docker Compose Multi-Stage Build and Healthy Stack](../evidence/figures/Screenshot%202026-12-19%20200400.png)

### 3.7 AWS CLI Automation
* **Reusable Script:** `scripts/aws_inventory.sh` executes three read-only AWS CLI operations across EC2, EBS, and S3 (`describe-instances`, `describe-volumes`, `get-bucket-versioning`), validates JSON outputs with Python 3, and writes timestamped audit evidence.
* **Execution Command:**
  ```bash
  ./scripts/aws_inventory.sh --region us-east-1 --instance-id i-0bd8c68375d410960 --bucket cloudlab-reserve-manuals-036136800740
  ```
* **Result:** `T7 PASS` — evidence committed under `docs/evidence/T7/runs/20261219T184032Z-30918/summary.txt` (commit `94ec5e5`).
* **CLI vs. Console:**
  * *Advantage:* Repeatable, scriptable, and produces machine-readable JSON evidence ideal for automated verification and version control.
  * *Limitation:* Steeper syntax learning curve (strict flag/parameter validation) and less visual feedback when inspecting complex VPC/Security Group relationships compared to the AWS Console.

![Figure 8: AWS CLI Inventory Script T7 PASS Output](../evidence/figures/Screenshot%202026-12-19%20204110.png)
```[cite: 2, 4, 6, 7, 8, 9, 10, 11, 12, 13]



---

## 4. Research and Trade-offs

### Decision 1: PostgreSQL Data Persistence Strategy
| Field | Details |
| :--- | :--- |
| **Decision question** | Where should PostgreSQL store its persistent data directory for a Dockerized single-EC2 deployment? |
| **Alternatives** | (A) Default container writable layer; (B) Docker named volume on EC2 root volume; (C) Separate 20 GiB EBS `gp3` volume bind-mounted to `/mnt/ebs-data/pgdata`. |
| **Criteria** | Data durability across container recreation, survivability across EC2 instance failure, backup/snapshot capability, cost. |
| **Sources** | AWS Amazon EBS Documentation; Docker Storage & Volumes Documentation. |
| **Evidence** | **Measured:** Executing `docker compose down` and `docker compose up -d` recreated all 3 containers in `16.9s` while preserving equipment ID `15` and all database tables in `/mnt/ebs-data/pgdata`. **Measured:** EBS Snapshot `snap-059dd16dbaaf06b68` completed for the 20 GiB volume. **Estimated:** 20 GiB `gp3` costs ~$1.60/month. |
| **Choice and justification** | **Option C (Separate EBS volume bind-mount).** It cleanly decouples database state from container lifecycles and the root OS disk, enabling fast point-in-time AWS snapshots at minimal cost. |
| **Limitations** | EBS volumes are bound to a single Availability Zone (`us-east-1a/b/...`). For multi-AZ high availability or automatic failover, Amazon RDS Multi-AZ would be required. |

### Decision 2: Equipment Manual Storage & Delivery Mechanism
| Field | Details |
| :--- | :--- |
| **Decision question** | How should uploaded equipment manuals be stored and served securely to end users? |
| **Alternatives** | (A) Local filesystem directory on EC2 served by Nginx; (B) Publicly readable Amazon S3 bucket; (C) Private Amazon S3 bucket with Versioning, Block Public Access, and backend-generated Presigned URLs. |
| **Criteria** | Security (least privilege), accidental-overwrite protection, durability, backend bandwidth overhead. |
| **Sources** | AWS S3 Security Best Practices; AWS S3 Presigned URLs Documentation. |
| **Evidence** | **Measured:** `get-public-access-block` confirmed all 4 public-block flags `true`; `list-object-versions` verified prior version retention on `version-test.txt`; live upload (`manuals/equipment-15-...png`) downloaded cleanly via a 300s Presigned URL. **Opinion:** Presigned URLs simplify frontend downloads without exposing bucket policies. |
| **Choice and justification** | **Option C (Private S3 + Versioning + Presigned URLs).** Eliminates public bucket exposure, protects against accidental overwrites via versioning, and offloads file download traffic directly to S3. |
| **Limitations** | Presigned URLs expire (300s), so users cannot bookmark raw download links; high-traffic global deployments would benefit from Amazon CloudFront in front of S3. |

### Decision 3: AWS Credential Management for Containerized Backend
| Field | Details |
| :--- | :--- |
| **Decision question** | How should the containerized Node.js backend authenticate with Amazon S3 on EC2? |
| **Alternatives** | (A) Static IAM User Access Key & Secret Key in `.env`; (B) EC2 IAM Instance Profile (`LabRole`) accessed via IMDSv2 with hop limit set to `2`. |
| **Criteria** | Credential leak risk, rotation overhead, compliance with AWS Learner Lab restrictions, container compatibility. |
| **Sources** | AWS IAM Best Practices; Amazon EC2 Instance Metadata Service (IMDSv2) Documentation. |
| **Evidence** | **Measured:** `git ls-files` confirmed zero `.env` or key files in Git; `aws sts get-caller-identity` verified `LabRole` assumption; `aws s3 ls` succeeded while `aws iam create-user` returned `AccessDenied`. **Measured:** Setting `http-put-response-hop-limit=2` immediately resolved container-to-IMDSv2 timeouts. |
| **Choice and justification** | **Option B (IAM Instance Profile + IMDSv2 hop limit 2).** Eliminates long-lived credentials on disk, enforces temporary auto-rotated tokens, and respects Learner Lab IAM boundaries. |
| **Limitations** | Setting hop limit to `2` allows any container on the host to assume the EC2 instance role. In multi-tenant or Kubernetes environments, fine-grained per-pod roles (IRSA / Pod Identity) would be preferred. |

---

## 5. Verification and Recovery

### 5.1 Test Execution Summary (T1–T8)
| ID | Test Goal | Key Steps | Expected Result | Actual Result | Status | Date | Evidence Ref |
| :---: | :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **T1** | Local/Live Stack Startup | Run `docker compose up -d` and check health | All 3 containers `Up` & healthy | `db` healthy (5.9s), `backend` healthy (16.7s), `frontend` up (16.9s) | **PASS** | 2026-12-19 | Fig. 7 / `docker compose ps` |
| **T2** | Public Web Access | Request `[http://3.91.184.110](http://3.91.184.110)` | `HTTP 200 OK` serving React app | `HTTP/1.1 200 OK` (`nginx/1.31.11`) | **PASS** | 2026-12-19 | Fig. 3 / PowerShell `curl.exe -I` |
| **T3** | Workflow A: Create Equipment & Upload Manual | Create equipment ID `15`, attach manual PNG, open presigned URL | `201 Created`, S3 object stored, presigned URL opens file | Stored `manuals/equipment-15-...png` (114,111 bytes); URL opened cleanly | **PASS** | 2026-12-19 | Fig. 6 / `aws s3 ls` |
| **T4** | Workflow B: Browse & Reserve | Load catalog and verify persisted equipment/reservations | Data served from PostgreSQL via `/api/` | Equipment and reservation records rendered accurately | **PASS** | 2026-12-19 | Live UI Screenshot |
| **T5** | IAM Least Privilege & S3 Versioning | Run `s3 ls` (allow), `iam create-user` (deny), upload 2 versions | S3 allowed, IAM denied, 2 versions + Block Public Access on | `s3 ls` passed, `iam:CreateUser` -> `AccessDenied`, 2 versions recorded | **PASS** | 2026-12-19 | Fig. 4 & Fig. 6 |
| **T6** | Network Isolation | Test TCP ports `80`, `5000`, `5432` externally from PowerShell | Port `80` open; `5000` & `5432` blocked | Port `80`: `200 OK`; `5000`: `False`; `5432`: `False` | **PASS** | 2026-12-19 | Fig. 3 / PowerShell output |
| **T7** | AWS CLI Inventory Script | Run `scripts/aws_inventory.sh` with region, instance, bucket | 3 read-only AWS checks pass & write JSON | `RESULT: T7 PASS` across EC2, EBS, S3 versioning | **PASS** | 2026-12-19 | `docs/evidence/T7/runs/20261219T184032Z-30918/` |
| **T8** | Persistence & Backup Recovery | Run `docker compose down && up -d`; refresh UI; create EBS snapshot | Records survive recreation; snapshot `completed` | Equipment `15` & `/mnt/ebs-data/pgdata` intact; `snap-059dd16dbaaf06b68` `completed` | **PASS** | 2026-12-19 | Fig. 5 & `docs/evidence/T8/` |

### 5.2 Incident Diagnosis & Troubleshooting Log
1. **Incident 1 — Container Unable to Retrieve IAM Credentials (IMDSv2):**
   * *Symptom:* S3 uploads from `cloudlab-backend` failed with credential timeout errors despite `LabRole` working on the EC2 host.
   * *Root Cause:* EC2 enforces IMDSv2 with a default HTTP PUT response hop limit of `1`, which blocks packets crossing the Docker bridge NAT boundary (2 hops).
   * *Fix & Verification:* Executed `aws ec2 modify-instance-metadata-options --instance-id i-0bd8c68375d410960 --http-put-response-hop-limit 2`; backend immediately authenticated via `LabRole`.
2. **Incident 2 — HTTP 500 on Manual Upload (`POST /api/equipment/:id/manual`):**
   * *Symptom:* Creating equipment succeeded (`201`), but attaching a manual returned `500 Internal Server Error` in Nginx logs.
   * *Root Cause:* Inspection of `app/backend/routes/equipment.js` revealed an undefined `id` reference instead of `req.params.id`, throwing a `ReferenceError` inside the upload handler.
   * *Fix & Verification:* Corrected the parameter to `req.params.id`, rebuilt `cloudlab-backend`, verified end-to-end S3 upload and presigned URL download, and committed the fix to `main` (`94ec5e5`).
3. **Incident 3 — `t2.micro` Memory & BuildKit Constraints:**
   * *Symptom:* Building the React/Vite frontend risked OOM termination on 1 GiB RAM and required modern BuildKit support.
   * *Fix & Verification:* Added a 2 GiB swap file on the EBS volume and installed `docker-buildx` v0.19.3, enabling clean, repeatable builds.

---

## 6. Cost, Reflection and Conclusion

### 6.1 Monthly Cost Estimate (`us-east-1`)
*Assumptions: Single `t2.micro` On-Demand Linux instance (730 hrs/month), 1 public IPv4 address, 8 GiB root + 20 GiB data `gp3` EBS volumes, ~1 GiB changed snapshot blocks, < 1 GiB S3 Standard storage with light academic traffic.*

| Resource | Configuration | Est. Monthly Cost (USD) | Notes |
| :--- | :--- | :---: | :--- |
| **EC2 Compute (`cse363-app-ec2`)** | `t2.micro` On-Demand (730h) | ~$8.47 | $0.0116/hr; stops billing when instance is Stopped |
| **Public IPv4 Address** | 1 in-use Public IPv4 (730h) | ~$3.65 | $0.005/hr (AWS Public IPv4 charge) |
| **EBS Root Volume** | `gp3`, 8 GiB | ~$0.64 | $0.08 / GB-month |
| **EBS Data Volume** | `gp3`, 20 GiB (`/mnt/ebs-data`) | ~$1.60 | $0.08 / GB-month |
| **EBS Snapshot** | `snap-059dd16dbaaf06b68` (~1 GiB) | ~$0.05 | $0.05 / GB-month incremental |
| **S3 Bucket** | Standard (< 1 GiB, Versioning On) | ~$0.02 | Storage + minimal PUT/GET requests |
| **VPC, Subnets, IGW, SGs, IAM** | Custom VPC, SGs, `LabRole` | $0.00 | Standard AWS networking/IAM |
| **Total (24/7 Always-On)** | — | **~$14.43 / month** | **Drops to ~$2.31 / month when EC2 is Stopped** |

*See `docs/finops/COST_ESTIMATE.md` and `docs/finops/cost_estimate.csv` for detailed FinOps calculations.*

### 6.2 Hidden Charges to Watch
* **Public IPv4 Addresses:** Charged at $0.005/hr (~$3.65/month) even when attached to a free-tier-sized EC2 instance.
* **Unattached EBS Volumes & Orphaned Snapshots:** Stopping or terminating an EC2 instance does not automatically delete separate EBS volumes (`vol-0391ba9b83b9ee1b6`) or manual snapshots (`snap-059dd16dbaaf06b68`).
* **S3 Non-Current Versions:** With Versioning enabled, deleted or overwritten objects continue incurring storage charges unless an S3 Lifecycle Expiration rule is configured.
* **NAT Gateways & Data Transfer Out:** Adding a NAT Gateway (~$32.85/mo) or serving large files directly from EC2 rather than S3/CloudFront can rapidly escalate costs.

### 6.3 Cleanup / Teardown Checklist
* **Pre-Discussion:** Keep EC2 `i-0bd8c68375d410960` **Stopped** (not terminated) so the live stack can be started rapidly for evaluation.
* **Post-Discussion Full Teardown (see `docs/finops/CLEANUP_CHECKLIST.md`):**
  1. Terminate EC2 instance `i-0bd8c68375d410960` (releases Public IPv4).
  2. Delete EBS snapshot `snap-059dd16dbaaf06b68`, then delete EBS volume `vol-0391ba9b83b9ee1b6`.
  3. Empty all objects and non-current versions in `cloudlab-reserve-manuals-036136800740` and delete the S3 bucket.
  4. Delete custom Security Groups, Route Tables, IGW, Subnets, and VPC created for the project.

### 6.4 Lessons Learned & Future Improvements
* **Lessons Learned:** Container networking interacts directly with AWS metadata security (IMDSv2 hop limits); keeping database state on a separate EBS volume makes container rebuilds fearless; automating verification with CLI scripts (`T7`) eliminates manual console-checking errors.
* **Future Improvements:** Enable HTTPS via an Application Load Balancer (ALB) + ACM TLS certificate; add S3 Lifecycle rules to expire old object versions after 30 days; migrate PostgreSQL to Amazon RDS in the private subnet for automated backups and patching; implement CI/CD via GitHub Actions.

---

## Appendices

### Appendix A: Individual Contribution Log
Full team log is maintained in `CONTRIBUTIONS.md`. Key verified deployment commit:
* `94ec5e5` — **Abdullrahman Alkady** (2026-12-19): Fixed S3 manual upload route bug (`req.params.id`), configured EBS bind mount in `docker-compose.yml`, and committed `T7` AWS inventory evidence.

### Appendix B: AI-Assistance Declaration
Complete member-by-member AI usage disclosures are maintained in `docs/AI_DECLARATION.md`.

### Appendix C: Key Commands & Scripts
* **T7 Inventory Script:** `./scripts/aws_inventory.sh --region us-east-1 --instance-id i-0bd8c68375d410960 --bucket cloudlab-reserve-manuals-036136800740`
* **T8 Recreation Test:** `docker compose down && docker compose up -d && docker compose ps`
* **T8 EBS Snapshot:** `aws ec2 create-snapshot --volume-id vol-0391ba9b83b9ee1b6 --description "cse363-ebs-backup" --region us-east-1`
* **T6 Network Isolation (PowerShell):** `curl.exe -I [http://3.91.184.110](http://3.91.184.110)`; `Test-NetConnection 3.91.184.110 -Port 5432`; `Test-NetConnection 3.91.184.110 -Port 5000`

### Appendix D: Additional Figures
* **Figure 1:** AWS Architecture Diagram (`docs/architecture/`)
* **Figure 2:** EC2 Instance & Security Group Rules
* **Figure 3:** PowerShell T6 Port Verification (`80` Open, `5000`/`5432` Blocked)
* **Figure 4:** IAM `LabRole` Allowed (`s3 ls`) vs. Denied (`iam create-user`)
* **Figure 5:** EBS `/mnt/ebs-data/pgdata` Listing & Completed Snapshot `snap-059dd16dbaaf06b68`
* **Figure 6:** S3 Versioning (`ListObjectVersions`), Block Public Access & Presigned URL
* **Figure 7:** `docker compose ps` Healthy Containers
* **Figure 8:** `aws_inventory.sh` T7 PASS Output

### Appendix E: References
1. Amazon Web Services, *Amazon EC2 Instance Metadata Service (IMDSv2) Documentation*, AWS Docs.
2. Amazon Web Services, *Amazon EBS Volumes and Snapshots User Guide*, AWS Docs.
3. Amazon Web Services, *Amazon S3 Versioning, Block Public Access, and Presigned URLs*, AWS Docs.
4. Amazon Web Services, *IAM Best Practices — Using Roles for EC2 Applications*, AWS Docs.
5. Docker Inc., *Docker Compose Networking, Healthchecks, and Bind Mounts*, Docker Docs.
