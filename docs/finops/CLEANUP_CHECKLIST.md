# Final cleanup checklist — CloudLab Reserve
Owner: Sara Saeed Yousuf Saleh (22100159) · Issue #9

**Do not execute teardown until the demo/evidence review is complete and the team approves.** Target only project-owned resources in the verified region/account. Preserve required snapshots and evidence until the instructor confirms retention. No automated deletion is provided intentionally.

| Done | Resource / step | Action & verification |
|---|---|---|
| [ ] | Evidence and database | Save test results, approved DB backup if needed, final report and S3 versioning/snapshot evidence. Keep private copies secure. Confirm all team members are finished. |
| [ ] | Stack | From the deployed project directory: `docker compose down`. Do not add `-v` unless deliberate data deletion is approved. Verify project containers are removed. |
| [ ] | Database storage | If EBS is mounted, verify exact device/mount and no running DB process; safely unmount after the stack stops. Never detach the root disk of a running instance. |
| [ ] | EC2 | Terminate the team's exact instance via EC2 Console after approval. Confirm terminated; merely stopping leaves possible storage charges. Check no other team instances are affected. |
| [ ] | EBS volumes | Verify the root disk delete-on-termination flag and identify retained or temporary restored DB volumes. Delete project-owned volumes in available state only when backups are approved; verify disappearance. |
| [ ] | EBS snapshots | Delete only project-owned snapshots no longer needed. Check temporary restore-test volumes and snapshot storage. |
| [ ] | S3 | In the project bucket's console, empty all object versions and delete markers (including noncurrent versions), abort incomplete multipart uploads if present; then delete the bucket after approval. Verify bucket no longer exists. |
| [ ] | Public IP | Release only project-owned allocated Elastic IPs if present; auto-assigned public IPv4 typically releases at termination. Verify no unattached project Elastic IP remains. |
| [ ] | Networking | El-Kady verifies EC2/network interfaces removed; delete only project-created endpoints/NAT gateways if any, then custom security groups, subnets, custom route tables, detach/delete IGW and delete the custom VPC when dependencies allow. Keep default/shared resources. |
| [ ] | IAM | Do not delete Learner Lab managed LabRole or LabInstanceProfile. Only remove team-created IAM resources if allowed and confirmed unused. |
| [ ] | Final budget | Recheck EC2, EBS, snapshots, S3, EIP and VPC in the correct region; record final learner-lab balance and timestamp when dashboard updates. Send verified status and evidence to Farida. |

## Read-only checks
Use the same authorized CLI session and verified region; restrict output to the project components. A ResourceNotFound/NoSuchBucket result after approved deletion is expected. AccessDenied alone is not proof of deletion.

```bash
aws ec2 describe-instances --region "$REGION" --instance-ids "$INSTANCE_ID"
aws ec2 describe-volumes --region "$REGION" --volume-ids "$PROJECT_VOLUME_ID"
aws ec2 describe-snapshots --region "$REGION" --snapshot-ids "$PROJECT_SNAPSHOT_ID"
aws s3api head-bucket --region "$REGION" --bucket "$BUCKET"
aws ec2 describe-vpcs --region "$REGION" --vpc-ids "$PROJECT_VPC_ID"
```

Never run bulk delete or broad resource cleanup commands against an entire account. The checklist records completion only after verification on the deployed stack.
