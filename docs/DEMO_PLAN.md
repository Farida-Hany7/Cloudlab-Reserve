# Final Demonstration Plan (12-15 minutes + questions)

The handout requires five parts, and **all six members must speak**. The split below is a proposal: agree it with the team and edit the names if needed.
Target total: 14 minutes, leaving a minute of margin.

## 1. Speaker split

| Part (from the handout) | Speaker | Time | Content |
|---|---|---|---|
| 1. Problem and architecture | Abdelrahman Ahmed | 2:00 | Problem, users, Workflows A and B, architecture diagram, the 3 design decisions in one line each |
| 3a. AWS deployment and security: network | A. El-Kady | 2:00 | Custom VPC, subnets, IGW, EC2, security-group rules, T6 network tests (1 allowed + 2 blocked) |
| 3b. AWS security and storage | Ekram | 2:00 | LabRole and IAM matrix, T6 denied action, S3 versioning and presigned URL (T4), EBS snapshot and restore (T5) |
| 4. Docker and storage | Hussein | 2:30 | Dockerfile and Compose, networking (DB not published), health check and restart policy, two optimizations with the measured result, persistence after recreation (T2, T3) |
| 5a. Operations and cost | Sara | 2:30 | AWS CLI script (T7), failure and recovery (T8), cost table, cleanup checklist |
| 2 and 5b. Live workflow, validation and limitations | Farida | 3:00 | Live user workflow on EC2 (T1), smoke test, summary of T1-T8 results, limitations, lessons learned |

Everyone must also be able to answer questions outside their own area (part of the individual mark), so each member should read the whole README and the test plan.

## 2. Slide outline (about 10 slides, little text, evidence screenshots)

1. Title, team, roles
2. Problem and users
3. Architecture diagram (final version)
4. Design decisions (3) with the measured result
5. AWS network and security (VPC, EC2, SG, T6)
6. IAM, S3, EBS (T4, T5)
7. Docker design and improvements (before/after measurement)
8. Persistence and container cooperation (T2, T3)
9. Automation, failure and recovery, cost (T7, T8)
10. Results table T1-T8 (pass/fail), limitations, lessons learned, thank you

## 3. Live demo run order

1. Open the app on the EC2 address, as a student: search, request a slot (Pending Approval).
2. Try an overlapping slot: show the conflict rejection.
3. As a lab engineer: approve; as the student: see the status and open the manual through the presigned link.
4. Run `BASE_URL=http://<EC2-IP> bash tests/smoke_test.sh` (all passed).
5. Show `docker compose ps` (healthy), then stop the app container, diagnose with logs, recover (T8).
6. Show the data still present after the containers are recreated (T3).

## 4. Before the demo (checklist)

- [ ] Start the Learner Lab session and the EC2 instance early (sessions last up to 4 hours).
- [ ] Record the **new public IP** and use it in every command and slide.
- [ ] Generate the presigned URL shortly before the demo with a short expiry.
- [ ] Remove or reset test data created by earlier runs.
- [ ] Open all terminals and browser tabs in advance; check the font size is readable.
- [ ] Keep screenshots and a short backup video in case of an AWS or network failure.
- [ ] Rehearse once with a timer; each person keeps to their time.
- [ ] No keys, tokens or `.env` contents visible on screen.

## 5. Likely questions to prepare for

- Why EC2 and not a managed service? Why a separate EBS volume and not only Docker volumes?
- Difference between container storage, Docker volumes and EBS.
- Why IAM roles instead of access keys? What did the denied action show?
- What does the private subnet add when there is no NAT Gateway?
- Why is S3 used for manuals and EBS for the database?
- What happens after the EC2 stops and starts again?
- What are the MVP limitations (for example, roles are not enforced on the server)?
