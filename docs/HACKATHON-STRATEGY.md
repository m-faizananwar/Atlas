# OpenAI Build Week strategy

The official rules score Stage Two equally on technological implementation, design, potential impact, and quality of idea. Stage One checks basic viability and use of the required tools.

## Why Atlas can stand out

Generic coding agents, RAG chatbots, and AI PM tools are crowded. Atlas gives judges a complete workflow: a release fails, the system reconstructs why, TimeShift shows an alternate timeline, ProofPatch generates a fix, verification runs, and the system prepares recovery. GPT-5.6 handles multimodal/log reasoning; Codex contributes repository-aware implementation work.

## Three-minute demo

- 0:00–0:20: “Deployments fail every day; engineers jump between logs, GitHub, flags, and dashboards.”
- 0:20–0:55: Deploy the seeded checkout service and trigger the failure.
- 0:55–1:35: Reconstruct the causal timeline with evidence links.
- 1:35–2:15: Ask TimeShift what would happen without the feature flag.
- 2:15–2:45: Generate ProofPatch, run verification, and show rollback/blast radius.
- 2:45–3:00: End with the resolved incident report and postmortem.

## First vertical slice

1. Seeded repository and deployment/incident-fixture ingestion.
2. Structured events with timestamps, services, actors, and evidence references.
3. Causal timeline with strict JSON schema.
4. Counterfactual query and alternate-timeline explanation.
5. ProofPatch with generated test/fix or PR draft.
6. Verification result, rollback plan, and postmortem export.

## Evaluation

Use five incident fixtures. Measure event completeness, causal ordering, unsupported-causal-claim rate, counterfactual consistency, patch relevance, and time to a reviewable incident brief. Synthetic telemetry must be labeled as synthetic.

Sources: [official rules](https://openai.devpost.com/rules), [challenge page](https://openai.devpost.com/), [OpenAI Build Week](https://openai.com/build-week/).

