#!/usr/bin/env bash
# Read-only EC2/EBS/S3 inventory. Uses the AWS CLI default credential chain.
set -Eeuo pipefail

usage() {
  cat <<'HELP'
Usage: bash scripts/aws_inventory.sh --region REGION --instance-id ID --bucket NAME [--output-dir DIR]
Run on the EC2 host with LabRole or in an AWS CLI session using temporary Learner Lab credentials.
Writes JSON evidence for the three operations and a run summary. Does not create/delete resources.
HELP
}
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
region="" instance="" bucket="" out=""
while (($#)); do
  case "$1" in
    --region|--instance-id|--bucket|--output-dir)
      (($# >= 2)) && [[ "$2" != --* ]] || die "Missing value for $1"
      case "$1" in
        --region) region=$2;; --instance-id) instance=$2;;
        --bucket) bucket=$2;; --output-dir) out=$2;;
      esac
      shift 2;;
    -h|--help) usage; exit 0;;
    *) die "Unknown option: $1";;
  esac
done
[[ "$region" =~ ^[a-z]{2}(-[a-z0-9]+)+-[0-9]+$ ]] || die 'Supply a valid --region (e.g. us-east-1).'
[[ "$instance" =~ ^i-[0-9a-f]{8,17}$ ]] || die 'Supply a valid EC2 --instance-id.'
[[ "$bucket" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ && "$bucket" != *..* ]] || die 'Supply a valid S3 --bucket name.'
command -v aws >/dev/null || die 'AWS CLI is not installed.'
command -v python3 >/dev/null || die 'Python 3 is required to validate JSON results.'
export AWS_PAGER="" AWS_CLI_AUTO_PROMPT=off
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
stamp=$(date -u +%Y%m%dT%H%M%SZ)
out=${out:-"$root/docs/evidence/T7/runs/$stamp-$$"}
mkdir -p "$out"
summary="$out/summary.txt"
[[ ! -e "$summary" ]] || die "Output directory already contains a run: $out"
printf 'CloudLab Reserve | T7 AWS inventory\nUTC: %s\nRegion: %s\nInstance: %s\nBucket: %s\n' "$stamp" "$region" "$instance" "$bucket" > "$summary"
run() {
  local name=$1; shift
  printf '\n[%s] %s\n' "$name" "$(date -u +%FT%TZ)" | tee -a "$summary"
  local rc=0
  aws --region "$region" --output json "$@" > "$out/$name.json" 2> "$out/$name.stderr.txt" || rc=$?
  if ((rc != 0)); then
    printf 'FAIL: AWS CLI exit %s; see %s.stderr.txt\n' "$rc" "$name" | tee -a "$summary"
    return "$rc"
  fi
  if ! python3 -m json.tool "$out/$name.json" >/dev/null; then
    printf 'FAIL: invalid JSON response\n' | tee -a "$summary"
    return 1
  fi
  return 0
}
# 1. EC2 instance status and type.
run 01_ec2 ec2 describe-instances --instance-ids "$instance" --query 'Reservations[].Instances[].{InstanceId:InstanceId,Type:InstanceType,State:State.Name,AZ:Placement.AvailabilityZone,RootDevice:RootDeviceName}' || die "EC2 describe-instances failed; see $out."
python3 - "$out/01_ec2.json" "$instance" <<'PY' || die 'EC2 response does not contain the requested instance.'
import json, sys
rows = json.load(open(sys.argv[1]))
if not isinstance(rows, list) or not any(x.get("InstanceId") == sys.argv[2] for x in rows):
    raise SystemExit(1)
PY
printf 'PASS: requested EC2 instance found.\n' | tee -a "$summary"
# 2. EBS volumes attached to the instance (EBS operations use the EC2 CLI API).
run 02_ebs ec2 describe-volumes --filters "Name=attachment.instance-id,Values=$instance" --query 'Volumes[].{VolumeId:VolumeId,SizeGiB:Size,Type:VolumeType,State:State,Device:Attachments[0].Device,DeleteOnTermination:Attachments[0].DeleteOnTermination}' || die "EBS describe-volumes failed; see $out."
python3 - "$out/02_ebs.json" <<'PY' || die 'No attached EBS volumes found.'
import json, sys
rows = json.load(open(sys.argv[1]))
if not isinstance(rows, list) or not rows:
    raise SystemExit(1)
PY
printf 'PASS: attached EBS volume inventory captured.\n' | tee -a "$summary"
# 3. S3 bucket versioning status. Read-only, no user files downloaded.
run 03_s3 s3api get-bucket-versioning --bucket "$bucket" || die "S3 get-bucket-versioning failed; see $out."
python3 - "$out/03_s3.json" <<'PY' || die 'Invalid S3 response.'
import json, sys
data = json.load(open(sys.argv[1]))
if not isinstance(data, dict):
    raise SystemExit(1)
print("Bucket versioning:", data.get("Status", "Not configured"))
PY
printf 'PASS: S3 bucket versioning response captured.\nRESULT: T7 PASS (3 read-only AWS operations completed).\n' | tee -a "$summary"
printf 'Evidence: %s\n' "$out"
