# Backend Code Audit — Complete Guide

Audits a Node.js backend (Express / NestJS / Fastify) and writes a
client-ready, interactive HTML report — scores, evidence-backed findings, a
fix roadmap, PDF export.

**60-second version:** open the repo → `/audit` → answer 3 questions → get
`audit-reports/<Project>_Audit_Report.html`.

| | |
|---|---|
| Stacks | Express, NestJS, Fastify (Node.js only) |
| Question bank | ~190 questions, 22 categories |
| Evidence rule | Every finding cites a real `file:line` |
| Scores | 5 dimensions (0–10) → overall health (0–100) |
| Output | 1 self-contained HTML file, printable to PDF |
| Writes to your repo | Only `audit-reports/` — nothing else is touched |

---

## 1. Install & invoke

```
/plugin marketplace add vishwesh-chotaliya-simform/simform-claude-tools
/plugin install backend-code-audit@simform-tools
```

Restart Claude Code. Update later with `/plugin marketplace update
simform-tools` then `/plugin update backend-code-audit`.

Three ways to start an audit — all reach the same agent:

| How | Behavior |
|---|---|
| `/audit` | Smoothest. Asks the 3 questions, then runs. Optional target: `/audit ../api` or `/audit https://github.com/org/repo` |
| `@backend-code-audit-generator` | Also asks the 3 questions first — nothing is read until they're answered |
| Prose ("audit this backend") | Same. State the answers up front to skip the round trip |

**Manual install** (no plugin system) — keep the folder layout so checklists
resolve:

```bash
mkdir -p ~/.claude/agents ~/.claude/commands ~/.claude/checklists
cp plugins/backend-code-audit/agents/*.md       ~/.claude/agents/
cp plugins/backend-code-audit/commands/*.md     ~/.claude/commands/
cp plugins/backend-code-audit/checklists/*.json ~/.claude/checklists/
```

Copy `commands/` too — that's where `/audit` lives. No auto-updates this way.

---

## 2. The three intake questions

Asked once, before anything is read. They're asked in the main thread because
`AskUserQuestion` doesn't work inside subagents — the agent literally cannot
ask you itself, so it stops instead of guessing.

| # | Question | Options |
|---|---|---|
| 1 | **Audit Level** | Low *(recommended)* / Medium / High |
| 2 | **Configuration & Tooling Compliance** | Yes / No (+ optional custom checklist path) |
| 3 | **AI Tooling Readiness Level** | Yes / No (+ optional custom checklist path) |

The two toggles are independent — Yes/Yes, Yes/No, No/Yes, No/No all valid.
Low is *pre-selected*, never *assumed*: an unanswered question stops the run
rather than producing a report at a depth nobody chose.

**Not asked:** framework, database, language, repo size — all auto-detected.
**Worth volunteering:** project name, client, department, team size, project
age, known problem areas. These shape the report header and framing.

### Audit Level = depth, not coverage

All 22 categories run at every level. The level only gates how many questions
per category, via a fixed priority tag on each question.

| Level | Runs | Use it for |
|---|---|---|
| **Low** *(recommended)* | P1 (core) only | Pre-sales scans, triage, fast second opinion |
| **Medium** | P1 + P2 | When core questions aren't enough |
| **High** | P1 + P2 + P3 | Full due-diligence. Slow on a large repo |

Tiers nest (P1 ⊂ P1+P2 ⊂ all), so Low is "22 categories, lightly" — never "6
categories, deeply." The level never appears in the report.

---

## 3. What happens when it runs

Seven phases, in order.

**① Intake** — the three answers above. Fixed for the run, never changed
mid-audit.

**② Repository Discovery** — reads a fixed set of root files first
(`package.json`, lockfiles, `tsconfig.json`, `.env.example`, Dockerfiles,
compose files, CI workflows, `nest-cli.json`, README/CLAUDE.md), then follows
targeted second-tier reads only when a signal points there (e.g. `@prisma/client`
→ `schema.prisma`). No full-tree crawl. It resolves:

| What | How |
|---|---|
| Framework | NestJS checked **first** (it runs on top of Express/Fastify — checking independently would misclassify it), then Fastify, then Express. Genuine ambiguity is flagged, not guessed |
| Database(s) | Two layers: library from dependencies, then engine from `schema.prisma` / `ormconfig` / `knexfile` / `.sequelizerc`. Emitted as an **array with roles** (primary / cache / queue) — polyglot is the norm |
| Infra | CI/CD, cloud (AWS/Azure/GCP), Docker/K8s, queues, caching, monitoring. Absence is recorded as `detected: false`, not omitted |
| File roles | Controllers / services / repositories / models / middleware / routes / utils / config, via naming convention + framework corroboration |

Never opened: `node_modules/`, `dist/`, `coverage/`, `.git/`, minified files,
lockfile *contents*, test files.

Docs are cross-checked, not trusted: a README claim that matches code
corroborates a finding; a claim the code contradicts becomes the Fail
evidence; a claim alone can **never** produce a Pass.

**③ Technology Profile** — discovery output flattened into the record every
later step reads.

**④ Question Selection** — each question must clear two independent gates:
its priority tier ≤ chosen level, **and** it applies to the detected stack.

| Bucket | Runs when |
|---|---|
| Universal | Always |
| Framework-specific | That framework was detected (one framework only, ever) |
| Database-specific | That engine is in the detected list; relational-only items (3NF, triggers, stored procs, cursors) need Postgres/MySQL |
| Optional Technology | The named tech resolves in the profile — Sentry, Winston, Sonar, Redis, Socket.io, Docker, K8s, KeyVault, Swagger, RabbitMQ/Kafka |

Skips are logged with a reason, never guessed at. Questions needing something
outside the repo (Sonar dashboards, PR review history) or pure intake metadata
are skipped by design — the agent won't invent an answer it can't read.

**⑤ Evidence Collection** — starts from the role buckets the question implies,
never an unscoped repo-wide grep. Reads the specific function/config block,
not whole files. Records `path:line` for everything.

**⑥ Finding Evaluation** — each finding gets a status, a severity, and a
confidence:

| Status | Meaning |
|---|---|
| Pass | Implemented, no counter-evidence in what was inspected |
| Partial | Implemented in some but not all applicable places, or with an evidenced weakness |
| Fail | Absent or actively violated where it was expected |
| N/A | Gated out, or no code path where the concern could arise |

Severity (Fail/Partial only): **Critical** (live data/security/uptime risk) ·
**High** (next sprint) · **Medium** (this quarter) · **Low** (housekeeping).

Confidence is derived from the evidence, not vibes: **High** = definitive
config field or directly-read code with one plausible reading · **Medium** =
strong pattern match, or a sampling gap · **Low** = circumstantial, inferred
from naming alone, or conflicting signals. It's independent of status — a Fail
can be low-confidence and is flagged for verification rather than presented as
certain.

**Four guardrails against false positives:**
- No Pass/Fail without a concrete `path:line` citation.
- An absence claim must search *every* file in the relevant role bucket first.
- A repo-wide claim (duplication, naming consistency) needs 2+ independent
  files.
- Documentation corroborates; it never substitutes for code.

**⑦ Report Generation** — structure and content assembled first, branding
applied last. Branding is appearance only: it can never change a finding, a
severity, a score, or a section.

---

## 4. The question bank

~190 questions across 22 categories:

| | |
|---|---|
| **Security & access** | Security (18) · Auth (10) |
| **Design** | Architecture (10) · API Design (7) · Framework-specific (14) |
| **Data** | Database (21 — MongoDB / Postgres+MySQL / Redis) |
| **Runtime** | Node.js Runtime (9) · Performance (7) · Scalability (7) · Reliability (10) |
| **Operations** | Logging & Monitoring (9) · Error Handling (5) · DevOps (14) · Dependencies (8) |
| **Craft** | Code Quality (9) · Maintainability (3) · Documentation (5) · Version Control (4) · Code Review (2) · i18n (2) |
| **AI** | AI Readiness (17) |

Plus Project Discovery (22) — intake metadata only, never scored. Anything
resolvable from discovery is filled in automatically rather than asked.

---

## 5. Two optional side-checks

Both are separate from the question bank, unscored, and never touch the Health
Score. Each runs right after Discovery, independently, and produces its own
report section. Toggle No → the section is simply **absent**, never rendered
as "skipped."

### Configuration & Tooling Compliance

One narrow question per item: *is this standard practice present or missing?*
Error monitoring (Sentry), ESLint, Prettier, structured logger, real unit
tests, coverage reporting, AI agent instruction file, CI/CD, Swagger/OpenAPI,
README.

Flat Present/Missing — no severity, no partial credit. Present cites the
matched dependency/file; Missing gets a one-line, stack-specific remediation.
Detection is exhaustive before anything is called Missing.

Overlap with the question bank is deliberate: the checklist answers *"is it
there?"*, the bank answers *"how well is it done?"*

### AI Tooling Readiness Level

A different question: *how far has this project wired AI coding-agent tooling
into its own dev workflow?* Detected across any AI tool (Claude Code, Cursor,
Windsurf, Continue, Aider, Copilot) — not just Claude Code.

Seven detected categories: root instruction file · tool-specific config ·
custom subagents · skills · slash commands · MCP integration · hooks/CI
automation. They roll up into one level:

| Level | Name | Criteria |
|---|---|---|
| **4** | Advanced / Orchestrated | Instruction file + 2 of (subagents/skills/commands) + MCP or hooks |
| **3** | Extended | Instruction file + 2 of (subagents/skills/commands) |
| **2** | Structured | Instruction file + a tool config or any one other artifact |
| **1** | Basic | Instruction file only |
| **0** | None | No instruction file |

Each level contains the one below, so the project gets the highest it actually
qualifies for. The instruction file is the gateway: without it the level is 0
no matter what else exists — but MCP configs or `.claude/agents/` found
without one get called out as an explicit note rather than silently dropped.

Scoped to *dev tooling maturity only* — whether the app itself calls an LLM in
its business logic is a different question this doesn't answer.

### Custom checklists

Both read a JSON file. Defaults ship in this plugin's `checklists/` and are
**never** read from the audited repo. To use a department- or client-specific
list, name it when you answer the toggle:

```
Yes, use ./audit-config/fintech-compliance.json
```

Detection rule types available in both files: `dependency`, `file-exists`,
`package-json-field`, `json-field`, `package-script`, `discovery-signal`,
`ci-workflow-contains`, plus `all` / `any` for composition. A custom
AI-readiness file can relabel levels but not redefine the level arithmetic.

A named custom path that's missing or invalid **stops the run** — it never
silently falls back to the default, because a team asking for their own list
did so precisely because it differs.

---

## 6. Scoring & effort

| Metric | Formula |
|---|---|
| Dimension score (0–10) | From the Pass/Partial/Fail mix in that category |
| Health Score (0–100) | (Security + Performance + Architecture + Maintainability + DevOps) ÷ 5 × 10 |
| Total issues | Critical + High + Medium + Low |
| Total effort | Sum of every finding's estimate |

All five dimensions always carry a real score — every category runs at every
level, so there's never a "not assessed" dimension or a reduced denominator.
Computed once at generation, not recalculated in the browser.

Effort has no formula — each fix is matched to the nearest band:

| Band | Time | Typical |
|---|---|---|
| Quick Fix | Hours – 1 day | Config/typo fix, add rate limiting, validation |
| Medium Fix | 1–2 weeks | N+1 queries, indexes, dependency updates, test coverage |
| Major Fix | 2–4 weeks | Encryption, framework upgrade, architecture refactor |
| Large Project | 1–3 months | Framework replacement, full redesign, coverage from zero |

Rough calibration: a strong boilerplate lands ~82/100, an acceptable client
project ~60/100, a problem project ~36/100.

---

## 7. The report

Written to `<audited repo>/audit-reports/<ProjectName>_Audit_Report.html`
(date-suffixed if it would overwrite an earlier run). That directory is the
**only** thing written to the client's working tree — no `.gitignore` edits,
no commits, no other files touched. Consider gitignoring `audit-reports/`
yourself.

Sections, in fixed order:

1. Header & metadata — project, client, department, stack, date
2. Executive summary — health score, issue counts, effort, top 3 actions
3. Health scorecard — Security · Performance · Architecture · Maintainability
   · DevOps, each 0–10 with a bar
4. Issues summary — counts by severity
5. Top urgent actions — 3–5, with effort
6. Detailed findings by category — title, priority, effort, description,
   business impact
7. Strengths identified
8. *Configuration & Tooling Compliance* — only if that toggle was Yes
9. *AI Tooling Readiness Level* — only if that toggle was Yes
10. Remediation roadmap — Immediate (<1wk) · Short-term (<1mo) · Medium-term
    (<1qtr) · Long-term
11. Investment summary
12. Recommendations by priority
13. Footer — generated by, date, confidentiality notice
14. Controls — Print/PDF, Download HTML, Reset

**Editable:** project/engagement metadata only (name, client, department,
date, confidentiality notice) — these live-update the header/footer.
**Locked:** every finding, score, strength, checklist result, and readiness
level, because they reflect what was actually found in the code.

Built as plain HTML5/CSS3/JS with `html2pdf.js` for export; Simform-branded,
light and dark themes, responsive, accessibility-checked.

**The report never mentions how it was made.** No audit level, no question
count, no toggle state, no "AI-generated" label, no coverage caveats, no
reference to any other audit run. It reads as a standalone professional audit
of the codebase — which is what you're handing a client.

---

## 8. Limits worth knowing

- **Node.js backends only.** Express, NestJS, Fastify. Other stacks aren't in
  the question bank.
- **High on a large repo is a long run.** Low is the default for a reason.
- **Evidence-backed ≠ infallible.** Low-confidence findings are flagged, but
  read the report before it goes out — you own what ships under Simform
  branding.
- **Questions needing external systems are skipped by design** — Sonar
  dashboards, PR review history, live pipeline logs. Not gaps; out of reach.
- **Client-facing and confidential.** Treat generated reports accordingly.

---

## 9. What's in the plugin

```
plugins/backend-code-audit/
├── agents/backend-code-audit-generator.md   the whole engine: discovery,
│                                            question bank, scoring, report
│                                            template, branding spec
├── commands/audit.md                        /audit — collects the 3 answers
├── checklists/config-checklist.json         compliance defaults
└── checklists/ai-readiness-checklist.json   AI readiness defaults
```

**To change it:** branch off `main`, edit under `plugins/backend-code-audit/`,
bump `version` in **both** `.claude-plugin/plugin.json` and the matching entry
in the root `.claude-plugin/marketplace.json` (users get no update without
it), then validate and open a PR:

```bash
claude plugin validate . --strict
claude plugin validate ./plugins/backend-code-audit --strict
```

Deeper reference — checklist JSON schemas, per-question priority tags, the
full branding token set — lives in `agents/backend-code-audit-generator.md`.
