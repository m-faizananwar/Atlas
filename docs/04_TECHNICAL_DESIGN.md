# Technical design

Start with a deterministic demo mode: a web UI calls an orchestration API, which loads repository fixtures, invokes structured GPT-5.6 reasoning, validates output, and returns streamable progress events. Codex-generated changes are written to a sandbox branch or patch artifact for human review.

## Constraints

- strict schemas for event graphs, counterfactuals, patches, and reports;
- reproducible fixtures before live integrations;
- no production writes;
- clear fallback when model output is invalid or unavailable.

