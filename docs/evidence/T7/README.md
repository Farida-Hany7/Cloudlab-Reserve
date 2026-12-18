# T7 — Reusable AWS CLI automation
Owner: Sara · Issue #9

**Preconditions:** EC2 exists, manual S3 bucket exists, authorized AWS CLI session, AWS CLI and Python 3.

1. Run `bash scripts/aws_inventory.sh --region "$REGION" --instance-id "$INSTANCE_ID" --bucket "$BUCKET"`.
2. Review 01_ec2.json, 02_ebs.json, 03_s3.json and summary.txt in the timestamped evidence folder. Expect all three operations to complete with exit 0; inspect actual versioning status separately.
3. Run the same command again to demonstrate reusability (new timestamped output folder).
4. Demonstrate a deliberate AWS error with a structurally valid but nonexistent EC2 instance ID:
   ```bash
   bash scripts/aws_inventory.sh --region "$REGION" --instance-id i-00000000000000000 --bucket "$BUCKET"
   echo "Exit code: $?"
   ```
   Expect an AWS error and nonzero exit code. Also test missing arguments (omit --bucket); expect input validation before any AWS operation.
5. From the repository root, execute the QA plan secret-pattern scan and capture the result:
   ```bash
   grep -rniE 'AKIA|aws_secret|password=' scripts/
   echo "grep exit code: $?"
   ```
   No matches and exit code 1 are expected (grep exit 2 indicates an error). This is a limited pattern scan, not a comprehensive secret audit.
6. Save the actual success and deliberate error output, secret-scan result, and reviewed JSON results. Capture terminal screenshots only for real runs; redact sensitive identifiers before committing.

**Acceptance:** resource inventory returned for the provided EC2, attached EBS and S3 bucket, repeat successfully, invalid input fails cleanly. No credentials embedded or printed.

**Live status:** NOT RUN — pending actual team resource values and authorized AWS CLI. Local mock tests only validate automation control flow; do not submit those as AWS evidence.
