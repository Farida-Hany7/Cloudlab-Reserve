# Automation & FinOps — Sara Saeed Yousuf Saleh
**ID:** 22100159 | CSE363 Cloud Computing | CloudLab Reserve

Scope: Milestone B Step 2E ([Issue #8](https://github.com/Farida-Hany7/Cloudlab-Reserve/issues/8)) and Milestone C Step 5D ([Issue #9](https://github.com/Farida-Hany7/Cloudlab-Reserve/issues/9)).

## Deliverables
| Requirement | File | Status |
|---|---|---|
| Three CLI operations | scripts/AWS_CLI_COMMANDS.md | Prepared |
| Reusable automation | scripts/aws_inventory.sh | Implemented, locally mock-tested |
| Learner Lab budget | docs/finops/LAB_BALANCE.md | Monitoring procedure; actual values not available |
| Initial and final pricing estimate | docs/finops/COST_ESTIMATE.md, cost_estimate.csv | Assumption-based; actual Calculator export and reconciliation pending |
| T7 | docs/evidence/T7/README.md, scripts/aws_inventory.sh | Ready for live run; no AWS evidence yet |
| T8 | docs/evidence/T8/README.md, scripts/t8_recovery.sh | Ready for deployed stack; no Docker evidence yet |
| Cleanup | docs/finops/CLEANUP_CHECKLIST.md | Checklist ready; execute only with team approval |
| Local verification | tests/test_sara_automation.py | Eight mock tests passed; no real resources accessed |

## Quick run order
1. **Step 2E:** El-Kady's Issue #2 comment lists instance `i-0bd8c68375d410960` in `us-east-1`. The repository's .env.example lists bucket `cloudlab-reserve-manuals` (configured name; not independently verified against AWS). On EC2 or an authorized lab session with AWS CLI and Python 3:
   ```bash
   REGION=us-east-1
   INSTANCE_ID=i-0bd8c68375d410960
   BUCKET=cloudlab-reserve-manuals
   bash scripts/aws_inventory.sh --region "$REGION" --instance-id "$INSTANCE_ID" --bucket "$BUCKET"
   ```
2. Review inventory, fill the actual pricing inputs, and copy actual Learner Lab balance. Export the calculator estimate in the AWS Pricing Calculator after matching actual resources. See COST_ESTIMATE.md.
3. **Milestone C T7:** Repeat inventory; demonstrate a deliberate wrong instance ID, capture nonzero exit code, and perform the secret scan in the T7 evidence guide. Save reviewed output and screenshots.
4. **Milestone C T8:** After Hussein deploys the stack, and after Step 4/final persistence changes are ready, coordinate a brief interruption and run on EC2:
   ```bash
   bash scripts/t8_recovery.sh --confirm-stop
   ```
   Specify `--compose-file /actual/deployed/compose.yaml` if the script is outside the deployed project or both Compose files exist. No database volumes are removed. Run the follow-up smoke test and capture backend restart/health configuration as described in the T8 evidence guide.
5. Send sanitized T7/T8 evidence, calculator export and balance records to Farida, with the checklist. After final demo and approval, use the cleanup checklist; confirm actual resource cleanup.

## Local verification
```bash
bash -n scripts/aws_inventory.sh scripts/t8_recovery.sh
python3 -m unittest discover -s tests -p test_sara_automation.py -v
```
Eight mock scenarios passed: AWS success, missing input, AWS denied, both Compose layouts, failed baseline, emergency recovery, and missing stop confirmation. These are simulated CLI tests, not AWS/Docker evidence.

## Handoff and review
The files are additive and do not modify the team's application, deployment or test plan. The current GitHub main and Hussein's supplied ZIP use different Compose service names and port mappings; the T8 script handles either. In the GitHub main observed on 18 Dec 2026, Compose build contexts point to ./backend and ./frontend while the source is under app/. Hussein owns that fix/deployment; confirm the final deployed compose file before T8.

Evidence folders `runs/` are ignored intentionally to prevent accidental publication of raw logs. After review, add only sanitized selected files under docs/evidence/T7 and T8.

Suggested PR title: `Add reusable AWS inventory, T7/T8 automation and FinOps deliverables`

Suggested PR description:
- Step 2E: three read-only CLI operations, reusable inventory and initial cost estimate.
- Step 5D: controlled backend stop/recovery workflow, evidence collection, final architecture cost model and cleanup checklist.
- Verified eight local mocked scenarios; live AWS/Docker runs, budget screenshots and Calculator export pending actual resources/deployment.

AI assistance: ChatGPT helped draft the scripts, test scaffolding and documentation. Bash syntax and simulated CLI cases were tested locally; Sara should review implementation, run it in the authorized lab and document actual results. Farida can consolidate this disclosure in docs/AI_DECLARATION.md.
