# Milestone C - Submission Checklist

Submit ONE team package or repository link on Canvas. The repository must be accessible to the teaching team.

## 1. Required contents (handout section 7)

- [ ] Complete source code and requirements/dependencies
- [ ] Dockerfile(s), `compose.yaml`, `.dockerignore`, `.env.example`
- [ ] README with prerequisites, local startup, AWS deployment, testing, troubleshooting and teardown
- [ ] AWS architecture diagram showing users, EC2, VPC/subnets, security groups, IAM, EBS, S3 and data flows
- [ ] Cloud configuration evidence (screenshots or non-sensitive outputs), scripts, representative logs, backup/restore evidence
- [ ] Technical report, about 5-10 pages (excluding cover, references and appendices)
- [ ] Test-case evidence for T1-T8 (goal, steps, expected, actual, pass/fail, date, evidence reference)
- [ ] Cost analysis (AWS Pricing Calculator table with assumptions and region)
- [ ] Source references
- [ ] Individual contribution table (`CONTRIBUTIONS.md`)
- [ ] AI-assistance declaration (`docs/AI_DECLARATION.md`, every member's use included)

## 2. Technical requirements spot-check (R1-R8)

- [ ] R1 App runs on EC2 and is reachable; AMI, instance type, Region/AZ, bootstrap and SG rules documented
- [ ] R2 Custom VPC, public + private subnet, IGW, route tables; private subnet has no route to the IGW; 1 allowed + 2 blocked paths recorded
- [ ] R3 IAM matrix, LabRole used, allowed and denied action shown, no credentials committed
- [ ] R4 Separate EBS volume mounted and bound to DB data; data survives recreation; snapshot and restore shown (or approved alternative)
- [ ] R5 S3 bucket with versioning, a prior version shown, presigned URL, Block Public Access on
- [ ] R6 At least two cooperating services, Compose networking, `.env.example`, restart policy, health check, two improvements with one measured comparison
- [ ] R7 At least 3 CLI operations over 2 services, one reusable script, advantage and limitation of the CLI explained
- [ ] R8 Status/metrics and logs captured, failure scenario shown, cost table, hidden charges, tested cleanup
- [ ] Section 6: three design decisions, each with alternatives, criteria, source, labeled evidence (measured/estimated/opinion), choice, limitations

## 3. Repository checks (run in Git Bash inside the repo)

- [ ] `git status -sb` shows nothing uncommitted and no "ahead" message
- [ ] `git ls-files | grep -i -E "pem|key|\.env$"` prints nothing
- [ ] Instructor and TAs are added as collaborators if the repo is Private
- [ ] Every member has commits under their own account (the log and history are part of the individual mark)

## 4. Clean-clone test (reproducibility)

1. Clone the repo into a new empty folder: `git clone <repo-url> test-clone`
2. Follow only the README: `cp .env.example .env`, edit it, `docker compose up -d --build`
3. `bash tests/smoke_test.sh` against the local stack
- [ ] The stack starts and the smoke test passes without any undocumented step
- [ ] Anything that needed an extra step was added to the README

## 5. Final run before the deadline

- [ ] README has no remaining **TODO** lines
- [ ] Report and README links to images and files work on GitHub
- [ ] Demo rehearsed with timer (12-15 minutes), speaker split agreed (`DEMO_PLAN.md`)
- [ ] Teardown: after the demo and grading window, run the cleanup checklist so nothing keeps charging
