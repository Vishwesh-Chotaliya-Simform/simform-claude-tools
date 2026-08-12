# Changelog

## backend-code-audit

### 1.0.0

Initial release, packaged as a Claude Code plugin.

- Repository Discovery: auto-detects framework (Express / NestJS / Fastify),
  database(s), infra, and file roles.
- Master Question Bank: ~190 questions across 22 categories, filtered by
  detected stack and by Audit Level (Low / Medium / High).
- Evidence-backed findings with exact `file:line`, status, severity, and
  confidence, plus false-positive guardrails.
- Scoring across 5 dimensions, effort estimation in 4 bands.
- Optional Configuration & Tooling Compliance checklist (own toggle + report
  section).
- Optional AI Tooling Readiness Level, graded 0–4 (own toggle + report
  section).
- Interactive, self-contained, Simform-branded HTML report with PDF export.

**Changed from the pre-plugin version:** bundled checklists now resolve from
`${CLAUDE_PLUGIN_ROOT}/checklists/` with a documented fallback order, instead
of the hardcoded `.claude/agents/*.json` path. That old path only worked when
the agent lived inside the repo being audited — under any other install the
agent would have failed to find its own checklists and aborted the run.
