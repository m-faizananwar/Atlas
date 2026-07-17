# Competitive landscape

Borrow familiar patterns, not proprietary code, copy, or UI.

| Product | Borrow | TimeShift's distinction |
| --- | --- | --- |
| Sentry | Issue grouping, stack traces, releases, performance context | Counterfactual timelines and repository-aware remediation are the core interaction. |
| Datadog | Dashboards, deploy markers, monitors, incident workflows | A narrow, explainable causal story instead of a broad observability suite. |
| Grafana | Explore panels and annotations | Reasoning over a curated event graph. |
| PagerDuty | Escalation, runbooks, postmortems | The “what if?” intervention analysis. |
| Linear/GitHub | Ownership, status, review, handoff | A reviewable fix generated from the reconstructed failure. |

## Product boundaries

- Label edges as observed, inferred, or uncertain.
- Never execute production changes automatically.
- Do not build five shallow integrations before the core loop works.
- Do not claim guaranteed root cause or guaranteed success.
- Do not treat synthetic telemetry as real production evidence.

Sources: [Sentry](https://sentry.io/), [Datadog](https://www.datadoghq.com/), [Grafana](https://grafana.com/), [PagerDuty](https://www.pagerduty.com/), [GitHub developer tools](https://github.com/features).

