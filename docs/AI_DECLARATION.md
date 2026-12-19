# AI Assistance Declaration

| Date | Member | Tool | Purpose | How output was reviewed/verified |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-18 | Farida Hany | Claude | Repo structure, test plan, smoke test script, review of MVP code | Ran the smoke test locally (23/23 passed); checked the test plan against the course handout |
| 2026-12-18 | Abdelrahman Ahmed | ChatGPT / Copilot | Scaffolding Express API routes, PostgreSQL schema, and Docker Compose configuration | Tested all endpoints locally and verified container startup and API contracts |
| 2026-12-19 | Abdullrahman Alkady | Gemini | Debugging EC2 IMDSv2 hop limit & S3 upload route bug, AWS verification commands (T6–T8, R5), and structuring the final technical report | Verified all fixes live on EC2 (`3.91.184.110`), ran `aws_inventory.sh` (T7 PASS), tested container recreation & EBS persistence (T8), and verified S3 versioning/security via AWS CLI |
| 2026-12-19 | Sara Saede | ChatGPT / Claude | Structuring `aws_inventory.sh` CLI checks and AWS Pricing Calculator FinOps tables | Validated script JSON parsing against AWS CLI output and cross-checked pricing rates in `us-east-1` |
| 2026-12-19 | Hussein Ahmed | ChatGPT / Copilot | React UI components, Nginx reverse-proxy config, and Dockerfile multi-stage optimization | Built and tested containers locally and verified UI routing through port 80 |
| 2026-12-19 | Ekram Wael | ChatGPT | Drafting IAM permission matrix, VPC subnet/route rationale, and evidence tracker templates | Cross-checked security group rules and IAM allow/deny behavior against live AWS resources |
