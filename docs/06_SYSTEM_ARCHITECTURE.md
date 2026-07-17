# System architecture

```text
Browser UI
   ↓
Web/API layer
   ↓
Agent orchestrator ──→ GPT-5.6 structured reasoning
   ↓                         ↓
Fixture repository       Evidence/event graph
   ↓
Sandbox patch + tests ──→ Verification result
   ↓
Human-approved recovery + postmortem
```

The first demo may use local fixtures and SQLite or JSON storage. Real observability connectors are later extensions, not MVP requirements.

