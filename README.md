# CloudLab Reserve
Smart Campus Lab & Equipment Booking System - CSE363 Cloud Computing, Alamein International University.

## Overview
Web-based system to discover lab equipment, request bookings, approve/reject them,
and securely retrieve manuals via short-lived S3 presigned URLs.

- **Workflow A (Discover & Request):** Student searches equipment, picks a slot, submits a request (Pending Approval).
- **Workflow B (Review & Retrieve):** Lab Engineer approves/rejects; student views status and gets a presigned link to the manual.

## Architecture
Single EC2 instance (t3.micro) in a custom VPC (10.0.0.0/16) running Docker Compose (App + DB containers),
a separate 20 GB gp3 EBS volume for DB data, a private S3 bucket (Block Public Access + Versioning) for manuals,
and LabInstanceProfile (LabRole) for IAM access without hard-coded credentials.

![Architecture](docs/architecture/architecture.png)

## Team
| Name | ID | Role |
|---|---|---|
| Abdelrahman Ahmed Sayed | 23101871 | Architect & Backend Lead |
| Abdullrahman Alkady | 23101418 | Compute & Networking |
| Ekram Wael | 23101865 | Identity & Storage |
| Hessein Ahmed Nassar | 22100597 | Docker & Deployment |
| Sara Saeed Yousuf Saleh | 22100159 | Automation & FinOps |
| Farida Hany Mohamed | 22100342 | QA Testing & Documentation |

## Repository Structure
- app/backend - Node.js/Express API
- app/frontend - React (Vite) app served by Nginx
- docker-compose.yml - App + DB + frontend stack
- infra/ - VPC, EC2, Security Group documentation
- scripts/ - AWS CLI commands and reusable automation script
- tests/ - test plan (T0-T8) and API smoke test
- docs/ - architecture, evidence, report templates

## Quick Start
(To be completed in Milestone B/C)
1. Copy `.env.example` to `.env` and fill in the values
2. Run `docker compose up -d --build`

## Testing
See tests/TEST_PLAN.md (T1-T8) and docs/evidence/.

## Teardown
(To be completed in Milestone C)

## AI Assistance Declaration
See docs/AI_DECLARATION.md.
