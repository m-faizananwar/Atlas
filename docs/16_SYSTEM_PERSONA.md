# Atlas — System Persona and Active Intelligence

## Product thesis

Atlas gives a software system an observable body, an evidence-grounded voice, and a supervised ability to protect itself. It does not pretend a server is conscious. It translates operational state into a coherent first-person interface so a person can understand what the system senses, believes, needs, proposes, and has proved.

The memorable product sentence is:

> Your software can finally tell you where it hurts, show you why, prove a repair, and ask before touching production.

## The body model

| Body concept | Atlas implementation | What the user sees |
|---|---|---|
| Body | Repository, services, release, runtime dependencies | Release topology and current health |
| Senses | Metrics, logs, traces, commits, migrations, flag events | Measured signals with evidence links |
| Pain receptors | Deterministic SLO/anomaly detectors | Exact threshold, value, time, and blast radius |
| Nervous system | Typed event bus and SSE | Live ordered activity across every panel |
| Brain | Seeded Release Commander, live/replayed Investigator, deterministic TimeShift | Hypotheses, causal timeline, uncertainty |
| Memory | Run event log, recordings, incident artifacts, postmortems | What happened, why, and prior learnings |
| Immune system | ProofPatch plus red-to-green verifier | Immutable incident-specific test and proven candidate repair |
| Voice | `atlas.voice` events derived from current evidence | Concise first-person status and requests |
| Hands | Deploy, investigate, patch, and recover tools | Locked actions requiring explicit human approval |
| Homeostasis | SLOs and healthy baseline | Healthy → injured → understood → repaired → stable |

## Voice contract

Atlas may speak in first person only when the statement is grounded in system state.

Good:

- “I’m hurt: checkout latency is 842 ms and errors reached 7.8%.”
- “I found the injury with 92% confidence; these three evidence sources support it.”
- “I reproduced the failure and proved the repair. I need approval before redeploying.”
- “I’m stable again: p95 is 198 ms and errors are 0.4%.”

Forbidden:

- Invented feelings, urgency, or confidence.
- Hidden chain-of-thought or unsupported causal narration.
- “I fixed production” before a passing proof gate and human approval.
- Manipulative language that pressures a user to approve an action.

Every voice event has a tone (`calm | pain | thinking | request | recovered`) and a message derived from typed events. Live model narration must be schema-validated and evidence-linked before display. Replay narration uses the same event contract.

## Active intelligence loop

1. **Observe continuously.** Senses append events to the run-scoped nervous system.
2. **Detect pain deterministically.** Code, not an LLM, decides that a threshold was breached.
3. **Speak precisely.** Atlas names the measured injury and asks to investigate.
4. **Build and test hypotheses.** The brain links claims to commits, flags, logs, and metric windows.
5. **Imagine safer timelines.** TimeShift explores what would have happened under a different intervention.
6. **Prepare an immune response.** Atlas locks the incident-specific regression test; ProofPatch creates the narrowest source repair without permission to alter that oracle.
7. **Prove before asking.** Recovery stays locked unless the test fails before and passes after.
8. **Request human consent.** The hands act only after explicit approval.
9. **Return to homeostasis.** Atlas verifies healthy signals and records the incident in memory.

## Multiple users and judges

Atlas does not assume one global operator. Each browser receives an opaque run ID stored for that tab session. API actions and the SSE subscription carry that run ID, and the server keeps a separate bounded `RunState` containing its event emitter, sequence, and log.

- A judge running a clone has an entirely separate process and state.
- Multiple judges using one hosted instance receive isolated event streams.
- Reset removes only the caller's run.
- Idle runs expire after two hours and the server retains at most 100 active runs.
- `/demo` has no accounts or personal data. The professional `/app/*` shell uses validated local or Supabase identities and workspace-scoped GitHub installation metadata; it never shares run events between browsers.

The public incident run is session-isolated rather than database-backed. The authenticated workspace shell is multi-user metadata, while a production incident plane can later replace the run-state map with Redis/Postgres behind the same event-store interface.

## Safety boundary

Atlas can be active without being reckless. It may observe, detect, investigate, simulate, draft, patch a sandbox, and verify autonomously. It may not deploy or make a consequential production change without explicit human approval. The persona makes this boundary visible: the brain and immune system can work; the hands remain locked.
