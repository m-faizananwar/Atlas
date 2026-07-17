# TimeShift repository conventions

- Build a polished, seeded incident-replay path before adding integrations.
- Label every causal edge as observed, inferred, or uncertain.
- Never execute production changes automatically; require human approval.
- Keep OpenAI model, prompt, schema, and fallback behavior documented.
- Never commit API keys, private telemetry, or unlicensed assets.
- Record important product and engineering choices in `docs/DECISION-LOG.md`.

