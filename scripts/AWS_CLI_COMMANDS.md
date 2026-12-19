# Step 2E — AWS CLI operations
**Owner:** Sara Saeed Yousuf Saleh (22100159) · Automation & FinOps · Issue #8

## Prerequisites
Use the AWS CLI v2 on the EC2 host with its LabRole (or an authorized AWS CloudShell/session in the Learner Lab). Python 3 is required by the reusable script. The credentials come from the AWS CLI credential provider chain, never from source code. Do not commit any credentials, session token, .env file or SSH private key.

Enter the actual team resource values interactively:
```bash
read -rp "AWS region: " REGION
read -rp "EC2 instance ID: " INSTANCE_ID
read -rp "S3 bucket name: " BUCKET
```

## Three read-only operations
| # | AWS service | Operation | Purpose |
|---|---|---|---|
| 1 | EC2 | describe-instances | Verify instance type, state and availability zone. |
| 2 | EBS (EC2 API) | describe-volumes | Verify attached root/data volumes, sizes, types and termination behavior. |
| 3 | S3 | get-bucket-versioning | Verify the manual bucket's versioning configuration. |

```bash
aws ec2 describe-instances --region "$REGION" --instance-ids "$INSTANCE_ID" --query 'Reservations[].Instances[].{Type:InstanceType,State:State.Name,AZ:Placement.AvailabilityZone}'
aws ec2 describe-volumes --region "$REGION" --filters "Name=attachment.instance-id,Values=$INSTANCE_ID" --query 'Volumes[].{VolumeId:VolumeId,SizeGiB:Size,Type:VolumeType,State:State}'
aws s3api get-bucket-versioning --region "$REGION" --bucket "$BUCKET"
```

Instead of typing them repeatedly, run the reusable script:
```bash
bash scripts/aws_inventory.sh --region "$REGION" --instance-id "$INSTANCE_ID" --bucket "$BUCKET"
```

The script saves JSON and a summary, validates responses and exits nonzero on missing arguments, missing CLI, invalid JSON or AWS errors. An empty versioning configuration means versioning is not configured; a successful inventory is not proof that versioning is enabled. If AccessDenied occurs, confirm the authorized session and the permitted operations with Ekram; do not broaden the LabRole just to pass a test.

Expected permissions: ec2:DescribeInstances, ec2:DescribeVolumes, s3:GetBucketVersioning for the manual bucket.

References:
- https://docs.aws.amazon.com/cli/latest/reference/ec2/describe-instances.html
- https://docs.aws.amazon.com/cli/latest/reference/ec2/describe-volumes.html
- https://docs.aws.amazon.com/cli/latest/reference/s3api/get-bucket-versioning.html
