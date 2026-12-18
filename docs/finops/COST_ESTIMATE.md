# CloudLab Reserve — AWS cost estimate
Sara Saeed Yousuf Saleh · 22100159 · Automation & FinOps
Issues #8 and #9 · USD · 18 December 2026

## Basis and assumptions
- Repository README specifies one t3.micro and a separate 20 GiB gp3 volume for PostgreSQL.
- The API contract and .env.example use us-east-1 (N. Virginia); verify the actual region.
- Linux On-Demand, shared tenancy, one public IPv4 while the instance is running.
- Root disk assumed 8 GiB gp3; confirm using AWS inventory. The data disk is not included in Milestone B because it is added in Step 4A.
- S3 Standard: 1 GB average storage including retained object versions, 1,000 PUT/COPY/POST/LIST and 5,000 GET requests per month.
- Milestone C: 5 GB billable Standard snapshot data; snapshots are incremental, not necessarily the full provisioned disk size. Temporary restore volume costs separately.
- No NAT gateway, EC2 load balancer, managed database or paid extra IOPS/throughput. Docker and PostgreSQL run on the single instance.
- Internet egress assumed within the account's remaining 100 GB/month AWS aggregate free transfer allowance; otherwise add regional transfer charges. Excludes taxes, credits, surplus T3 CPU credits, extra snapshot restore time and any unlisted resources.
- Compare 40 active hours/month (illustrative teaching-lab usage) and 730 hours/month. Storage remains allocated for the full month in either scenario. Stop the instance when safe, but attached/retained EBS, S3 and snapshots can still incur charges.
- These are a reproducible planning estimate from AWS public rates, not actual billing and not an exported AWS Pricing Calculator session. Reconcile with project inventory, export from the Calculator, and verify Learner Lab balance before final submission.

## Initial estimate — Milestone B (40 active hours)
| Service | Quantity | Unit rate | Monthly estimate |
|---|---:|---:|---:|
| EC2 t3.micro | 40 hours | $0.0104/hour | $0.416 |
| Public IPv4 | 40 hours | $0.005/hour | $0.200 |
| Root EBS gp3 | 8 GiB-month | $0.08/GiB-month | $0.640 |
| S3 Standard storage | 1 GB-month | $0.023/GB-month | $0.023 |
| S3 PUT/LIST requests | 1,000 | $0.005/1,000 | $0.005 |
| S3 GET requests | 5,000 | $0.0004/1,000 | $0.002 |
| **Total** | | | **$1.286 ≈ $1.29** |

## Final architecture estimate — Milestone C
| Service | Quantity / assumption | 40 active hours | 730 active hours |
|---|---|---:|---:|
| EC2 t3.micro | $0.0104/hour | $0.416 | $7.592 |
| Public IPv4 | $0.005/hour | $0.200 | $3.650 |
| Root EBS gp3 | 8 GiB × $0.08 | $0.640 | $0.640 |
| Separate DB EBS gp3 | 20 GiB × $0.08 | $1.600 | $1.600 |
| EBS Standard snapshot | 5 GB × $0.05 | $0.250 | $0.250 |
| S3 Standard storage | 1 GB × $0.023 | $0.023 | $0.023 |
| S3 PUT/LIST | 1,000 × $0.005/1,000 | $0.005 | $0.005 |
| S3 GET | 5,000 × $0.0004/1,000 | $0.002 | $0.002 |
| Internet egress | within remaining account free allowance | $0.000 | $0.000 |
| **Total** | Rounded after summing | **$3.136 ≈ $3.14** | **$13.762 ≈ $13.76** |

## AWS Pricing Calculator inputs
Open https://calculator.aws/ and create an estimate. Use the values above, then edit them to match the inventory. Add these services in N. Virginia:
1. Amazon EC2: Linux, shared tenancy, t3.micro, 1 instance, On-Demand; usage 40 or 730 hours/month. Include 8 GiB + 20 GiB gp3 (separate root and data disks for C), default IOPS and throughput. Add 5 GB Standard snapshot data if the interface exposes snapshots.
2. Amazon VPC: one public IPv4 for the same active hours. If the EC2 estimator already includes public IPv4, do not count it twice.
3. Amazon S3: Standard storage 1 GB, PUT/COPY/POST/LIST 1,000, GET 5,000, no extra egress beyond the remaining free allowance.
4. If EBS or snapshot is priced separately in the Calculator, add it only once. Review summary, export/share the estimate and record the timestamp, total and inputs in the report.
5. Compare with the actual Learner Lab balance and explain deviations (runtime, storage, retained versions/snapshots, and other resources).

## Sources (public rate references)
- EC2 instance example: https://docs.aws.amazon.com/pdfs/prescriptive-guidance/latest/optimize-costs-microsoft-workloads/optimize-costs-microsoft-workloads.pdf (t3.micro us-east-1 table)
- EC2 transfer allowance and terms: https://aws.amazon.com/ec2/pricing/on-demand/
- EBS gp3 and snapshots: https://aws.amazon.com/ebs/pricing/
- VPC/public IPv4: https://aws.amazon.com/vpc/pricing/
- S3: https://aws.amazon.com/s3/pricing/ and https://docs.aws.amazon.com/solutions/latest/live-streaming-on-aws-with-amazon-s3/cost-example-1.html
- EC2 Calculator guide: https://docs.aws.amazon.com/pricing-calculator/latest/userguide/ec2-estimates.html
- Calculator assumptions: https://aws.amazon.com/calculator/calculator-assumptions/
