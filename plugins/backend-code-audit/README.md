# Backend Code Audit Generator

Audits a Node.js backend repo (Express / NestJS / Fastify) and outputs a
client-ready, interactive HTML audit report — scores, evidence-backed
findings, a fix roadmap, and PDF export.

Everything the agent needs — discovery rules, the ~190-question bank, the
scoring model, the report template, and branding — lives in
`agents/backend-code-audit-generator.md`. `checklists/` holds three JSON files:
two driving the optional side-checks, and `scoring-model.json` holding the
Health Score weights.

## Install

```
/plugin marketplace add vishwesh-chotaliya-simform/simform-claude-tools
/plugin install backend-code-audit@simform-tools
```

See the [repo README](../../README.md) for updates and manual install.

## Run it

Open the repo you want audited in Claude Code and run:

```
/audit
```

Optionally point it elsewhere: `/audit ../other-service`, or `/audit
https://github.com/org/repo`.

**`/audit` is the smoothest path.** The command collects the three scoping
answers in the main conversation, then hands them to the audit agent. That
matters because `AskUserQuestion` is unavailable inside subagents — the agent
cannot ask you anything itself.

Invoking the agent directly (`@backend-code-audit-generator`) or asking in
prose also works: the agent refuses to start without the three answers, so
you'll be asked for them before anything runs. You can skip that round trip by
stating them up front:

```
Run a low-level backend audit on this repo, include the config/tooling
compliance check and the AI tooling readiness check.
```

### What it asks you

Three questions, asked once before anything runs:

1. **Audit Level** — Low (recommended) / Medium / High.
2. **Configuration & Tooling Compliance** — Yes / No (optional custom
   checklist path).
3. **AI Tooling Readiness Level** — Yes / No (optional custom checklist path).

The two toggles are independent — any Yes/No combination is valid. None of the
three is ever assumed on your behalf: Low is the *pre-selected* level, but an
unanswered question still stops the audit rather than guessing a depth you
didn't choose.

### Where the report lands

`<audited repo>/audit-reports/<ProjectName>_Audit_Report.html`. Add
`audit-reports/` to that repo's `.gitignore` if it shouldn't be committed.

Framework, database, language, and codebase size are **not** asked — they're
detected automatically during Repository Discovery.

### Useful context to give it

Not required, but improves the report header and framing: project name, client
name, department, team size, project age, known problem areas.

## How it works (8 steps)

1. **Intake** — the three questions above.
2. **Discover the repo** — auto-detects framework, database(s), infra, and maps
   files by role (controllers / services / repositories / etc). No manual stack
   input needed.
3. **Select questions** — filters the ~190-question bank to what fits this
   stack + level. Each enabled toggle's checklist runs independently against
   the same discovery output.
4. **Collect evidence** — reads real code/config, notes exact `file:line` for
   every finding.
5. **Judge each finding** — Pass / Partial / Fail / N/A + severity + confidence.
6. **Score** — findings roll up into the 5 weighted dimensions; effort is
   estimated per finding. You get a worksheet in chat showing the arithmetic.
7. **Build the report** — fills the HTML template, then applies branding.

## Audit Levels — depth, not coverage

All 22 categories are always checked. The level only changes how many
questions per category run, via a fixed priority tag on each question:

| Level | Runs | Use case |
|---|---|---|
| Low (recommended) | P1 (core) only | Fast pre-sales scan — the default choice |
| Medium | P1 + P2 | Deeper standard audit |
| High | P1 + P2 + P3 (all) | Full due-diligence |

Never shown in the final report — it's an internal setting only.

## Repository Discovery

Reads `package.json`, lockfiles, `tsconfig.json`, Dockerfiles, CI configs, and
README/CLAUDE.md first (no full-tree crawl). From that it detects:

- **Framework** — NestJS checked first (it can run on Express or Fastify
  underneath), then Fastify, then Express.
- **Database(s)** — as a list with roles (primary / cache / queue), since
  multi-DB setups are common.
- **Infra** — CI/CD, cloud provider, containers, queues, caching, monitoring.
- **File roles** — controllers / services / repositories / models / middleware,
  so later checks only read relevant files.

README/CLAUDE.md claims are cross-checked against real code — a doc claim alone
can never mark something "Pass," only support a finding already backed by code.

## The question bank

~190 questions across 22 categories — Security, Auth, API Design, Architecture,
Node.js Runtime, Framework-specific, Database, Performance, Scalability,
Reliability, Logging, Error Handling, Code Quality, Maintainability, DevOps,
Dependencies, Documentation, AI Readiness, Version Control, Code Review, i18n,
plus Project Discovery (intake only).

Each question only runs if it's relevant to the detected stack (e.g. Mongo
questions skip a Postgres project) and its priority fits the chosen level.
Irrelevant ones are skipped with a logged reason — never guessed at.

## Configuration & Tooling Compliance Checklist (optional)

A separate, faster check — not part of the ~190-question bank and not scored.
It answers one narrow question per item: *is this standard department practice
present or missing?* (Sentry-style error monitoring, ESLint config, Prettier, a
structured logger, real unit tests, test-coverage reporting, an AI agent
instruction file, CI/CD, Swagger/OpenAPI docs, a README.) Each item is a flat
file-existence / dependency / CI-content check against a checklist JSON — no
severity, no partial credit, just Present/Missing plus a one-line remediation
for anything missing.

Runs once, right after Repository Discovery, only if its toggle was Yes. Its
results feed one dedicated report section; if the toggle was No, that section
is simply absent — never shown as "skipped."

## AI Tooling Readiness Level (optional)

A second, independent side-check with its own toggle, checklist, and report
section (also unscored). It answers a different question than the Compliance
Checklist: not "is X present," but *how far has this project wired AI coding-agent
tooling into its own development workflow* — skills, custom subagents, slash
commands, MCP tool integration, hooks/automation, and a root instruction file
(CLAUDE.md / AGENTS.md / .cursorrules / etc.), detected across any AI coding
tool (Claude Code, Cursor, Windsurf, Continue, Aider, Copilot), not just Claude
Code.

It's scoped purely to dev-tooling maturity — whether the *app itself* uses an
LLM/AI SDK in its business logic is a different question this check doesn't
answer.

The seven detected categories roll up into a single graded **Level**:

| Level | Name | Needs |
|---|---|---|
| 0 | None | No root instruction file |
| 1 | Basic | Instruction file only |
| 2 | Structured | Instruction file + a tool-specific config (`.cursor/`, `.windsurf/`, etc.) or any one other artifact |
| 3 | Extended | Instruction file + 2+ of: custom subagents, skills, slash commands |
| 4 | Advanced / Orchestrated | Level 3, plus MCP integration and/or hooks/automation |

Each level's criteria fully contains the one below it, so the project always
gets the single highest level it actually qualifies for. No instruction file
caps the result at Level 0 regardless of what else is detected — that edge case
gets called out as a one-line note rather than silently dropped.

## Customizing the checklists

Both optional checks read a JSON file. Defaults ship in this plugin's
`checklists/` directory and are resolved automatically — they are **never**
read from the repo being audited.

To use a department- or client-specific list, just name the path when you
answer the toggle:

```
Yes, use ./audit-config/fintech-compliance.json
```

Schemas for both files are documented inside
`agents/backend-code-audit-generator.md` under "Checklist File Schema".

If a named custom path is missing or invalid, the agent stops and reports the
problem rather than silently falling back to the default.

## How a finding is judged

No finding gets a verdict without real evidence — an exact file and line. Each
one gets:

- **Status**: Pass / Partial / Fail / Not Applicable
- **Severity** (if Fail/Partial): Critical / High / Medium / Low
- **Confidence**: how solid the evidence is (direct code read vs. inferred pattern)

Guardrails against false positives: absence claims must check every relevant
file before concluding something's missing, and repo-wide claims (like
"inconsistent naming") need evidence from 2+ files, not one.

## Scoring & effort

Every finding is tagged with one of five dimensions, and the score is computed
from those findings — not judged by overall impression. The weights live in
`checklists/scoring-model.json`.

| Dimension | Weight | Why |
|---|---|---|
| Security | 30% | The failure mode most likely to end an engagement |
| Architecture | 20% | Drives remediation cost |
| Maintainability | 20% | Drives ongoing velocity on handover |
| Performance | 15% | Real, but usually fixable in a sprint or two |
| DevOps | 15% | Often environment-dependent rather than code-inherent |

| What | How it's calculated |
|---|---|
| Dimension score (0–10) | Start from the findings in that dimension: each Fail deducts by severity (Critical 3, High 2, Medium 1, Low 0.5), each Partial deducts half that. The total is then normalised by how many questions were actually evaluated, so a High-level run doesn't score lower than a Low run just for looking harder. |
| Critical cap | Any Critical finding caps its dimension at 6/10; three or more caps it at 4/10 — so a handful of severe issues can't be diluted by a long list of passes. |
| Overall Health Score (0–100) | `Σ (dimension × weight) × 10`, rounded |
| Security floor | If Security scores below 4/10, the overall is capped at 50 — a well-built but unsafe codebase shouldn't read as a comfortable number |
| Per-issue effort | No formula — the agent matches the fix type to the closest of 4 bands |
| Total effort | Sum of every issue's estimate |

Effort bands:

| Band | Time | Example |
|---|---|---|
| Quick Fix | Hours – 1 day | Config/typo fix, add rate limiting |
| Medium Fix | 1–2 weeks | Fix N+1 queries, add indexes |
| Major Fix | 2–4 weeks | Add encryption, refactor architecture |
| Large Project | 1–3 months | Framework replacement, full redesign |

Scores and effort are computed once at generation time — not editable. The
weights are deliberately fixed rather than asked per run, so two reports stay
comparable; point `/audit` at a different `scoring-model.json` if a department
or client genuinely needs its own weighting.

The report itself never shows the weights, the deductions or the formula — the
client sees five scores and a total. You get the full arithmetic as a worksheet
in chat, which is where to check it before sending anything out.

## The report

- One self-contained HTML file, printable to PDF, Simform-branded.
- Sections: Summary → Health Scorecard (5 dimensions) → Findings by dimension →
  Strengths → Configuration & Tooling Compliance *(only if that toggle was
  Yes)* → AI Tooling Readiness Level *(only if that toggle was Yes)* → Fix
  Roadmap (Now / Short-term / Medium-term / Long-term) → Investment Summary →
  Recommendations → Footer.
- Only project metadata (name, client, date, etc.) is editable. Findings,
  scores, the compliance checklist, and the AI readiness level/breakdown are
  locked, since they reflect what was actually found.
- The report never mentions how it was made — no audit level, no question
  count, no toggle state, no "AI-generated" label. It reads as a standalone
  professional audit.

## Notes & limitations

- **Node.js backends only.** Express, NestJS, and Fastify. Other stacks aren't
  covered by the question bank.
- **A High-level audit on a large repo is a long run.** Low is the default for
  good reason; reach for Medium or High only when you need the extra depth.
- **Findings are evidence-backed but not infallible.** Read the report before
  sending it to a client — you own what goes out under Simform branding.
- **Check the scoring worksheet.** The score is computed by a defined formula,
  but the agent does that arithmetic by hand. The worksheet in chat exists so
  you can verify the sum in a few seconds — do it before the report goes out.
- **Client-facing output.** Reports carry Simform branding and are intended for
  client/internal delivery; treat generated reports as confidential.
