# Demo script

1. Press Deploy on the seeded checkout service.
2. Show live progress: reading commits, comparing metrics, checking flags, reproducing failure.
3. Show the timeline: deploy → migration → flag → cache miss → latency → checkout errors.
4. Ask TimeShift what would happen without the flag.
5. Open ProofPatch and show the generated test/fix with evidence.
6. Run verification and show the rollback/redeploy plan.
7. Export the postmortem.

Fallback: if live generation fails, use a deterministic recorded fixture with the same UI and label it as demo mode.

