# CloudLab Reserve - Technical Report

Target length: about 5-10 pages, excluding the cover page, references and appendices.
Structure follows the course handout (section 7, "Recommended final report structure").

**Cover page:** project title, course (CSE363), team members with IDs, date, repository link.

## 1. Introduction
Problem, users, scope and functional requirements (Workflows A and B, MVP scope).

## 2. Architecture
Architecture diagram (users, EC2, VPC/subnets, security groups, IAM, EBS, S3, data flows), data flow description, AWS services used, network and security rationale (CIDR ranges, route tables, Internet Gateway, traffic path, why the private subnet exists without a NAT Gateway).

## 3. Implementation
Evidence for each area, with screenshots or non-sensitive command outputs:
- EC2: AMI, instance type, Region/AZ, rationale, bootstrap steps, security-group rules and why.
- VPC: custom VPC, public and private subnets, route tables, Internet Gateway.
- IAM: permission matrix, LabInstanceProfile (LabRole), why roles are preferred over access keys.
- EBS: separate volume, format, mount point, bind mount to DB data; container storage vs Docker volumes vs EBS.
- S3: bucket use case, versioning, Block Public Access, presigned URLs; why S3 for manuals and EBS for DB data.
- Docker: Dockerfiles, compose.yaml, networking, health checks, restart policy, two image/runtime improvements with one measured comparison.
- AWS CLI: operations, reusable script, one advantage and one limitation compared with the Console.

## 4. Research and trade-offs
At least three decisions, each on one page or less, using this record:

| Field | What to write |
|---|---|
| Decision question | One sentence |
| Alternatives | At least two feasible options, described fairly |
| Criteria | Factors used to compare (cost, security, effort, durability...) |
| Sources | At least one reliable source (official documentation preferred) |
| Evidence | Label every item as **measured**, **estimated** or **opinion** |
| Choice and justification | Selected option and why it fits this application |
| Limitations | What would make you choose differently |

At least one decision must include a small measurement or experiment (image size, rebuild time, memory, recovery time, connectivity test).

## 5. Verification and recovery
Test cases T1-T8 from `tests/TEST_PLAN.md`: goal, steps, expected output, actual result, pass/fail, date, evidence reference. Measured results, limitations, and the incident/recovery evidence (T5, T8).

## 6. Cost, reflection and conclusion
Estimated-cost table (instance runtime, EBS, S3, snapshots, chargeable network resources such as public IPv4) with assumptions and pricing region, hidden charges, tested cleanup checklist, lessons learned, future improvements.

## Appendices
- A. Individual contribution log (member, task, date, commit/evidence) - see `CONTRIBUTIONS.md`
- B. AI-assistance declaration - see `docs/AI_DECLARATION.md`
- C. Key commands and scripts
- D. Additional figures
- E. References (cite external code, tutorials and sources)
