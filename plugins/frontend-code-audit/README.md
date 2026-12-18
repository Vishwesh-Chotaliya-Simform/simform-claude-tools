# Frontend Code Audit Generator

Audits an Angular, React or Next.js codebase and outputs a client-ready,
interactive HTML audit report — scores, evidence-backed findings, a fix roadmap,
and PDF export. It is the frontend counterpart of
[`backend-code-audit`](../backend-code-audit) and produces the same style of
report.

## Install

```
/plugin marketplace add vishwesh-chotaliya-simform/simform-claude-tools
/plugin install frontend-code-audit@simform-tools
```

See the [repo README](../../README.md) for updates and manual install.

## Run it

Requires **Node.js 18 or newer** on the machine running Claude Code: the plugin's
own scripts compute the scores and build the report. Nothing is installed, and
nothing from the audited repo is run.

Open the repo you want audited in Claude Code and run:

```
/frontend-audit
```

Optionally point it elsewhere: `/frontend-audit ../web-app`, or
`/frontend-audit https://github.com/org/repo`.

It asks up to four questions, once, before anything runs:

1. **Audit Level** — Low (recommended) / Medium / High.
2. **Configuration & Tooling Compliance** — Yes / No.
3. **AI Tooling Readiness Level** — Yes / No.
4. **Which app to audit** — only if the repo holds several frontend apps. One
   run audits one app.

Nothing is assumed: an unanswered question stops the audit. You can answer up
front instead, for example `/frontend-audit --low --config --no-ai-readiness`.
Calling `@frontend-code-audit-generator` directly also works, but you must
include the answers, because a subagent cannot ask questions.

The report is written to
`<audited repo>/audit-reports/<ProjectName>_Frontend_Audit_Report.html`. Add
`audit-reports/` to that repo's `.gitignore` if it shouldn't be committed.

## What is supported

| Supported | Not supported |
|---|---|
| Angular 2+ | AngularJS 1.x |
| React apps (Vite, Create React App, custom Webpack) | React Native, Expo |
| Next.js (App Router, Pages Router, or both) | Remix, React Router framework mode, Gatsby, TanStack Start |
| Monorepos (Nx, Turborepo, workspaces), one app per run | Vue, Svelte, Astro and others |

The agent stops with a message on an unsupported stack.

## Audit Levels — depth, not coverage

Every category is checked at every level. The level only changes how many
questions per category run:

| Level | Runs | React | Next.js | Angular | Use case |
|---|---|---|---|---|---|
| Low (recommended) | P1 | 69 | 74 | 67 | Fast pre-sales scan |
| Medium | P1 + P2 | 150 | 160 | 150 | Standard audit |
| High | P1 + P2 + P3 | 184 | 195 | 184 | Full due-diligence |

Counts are maximums. Questions about features the app doesn't have are skipped.
The level never appears in the report.

## The question bank

215 scored questions in 25 categories: Architecture, Component Design, State
Management, Data Fetching, Routing, Client-Side Security, Authentication,
Framework Specific, Rendering, Loading Performance, Runtime Performance,
Accessibility, Responsive Design, Styling, Forms, SEO, Internationalization,
Error Handling, Monitoring, Code Quality, Testing, Build & CI/CD, Dependencies,
Documentation and Version Control.

A Next.js app gets the shared React questions plus the Next.js ones. Framework
questions are judged against the **installed version**: older syntax that was
current for that version is not a finding.

## Scoring

| Dimension | Weight |
|---|---|
| Security | 25% |
| Performance | 20% |
| Accessibility | 15% |
| Architecture | 15% |
| Maintainability | 15% |
| DevOps | 10% |

The formula is the same as the backend plugin's: deductions by severity,
normalized by how many questions were evaluated; Critical findings cap their
dimension at 6/10 (three or more: 4/10); and Security below 4/10 caps the
overall score at 50. SEO findings count under Architecture.

**Do not compare a frontend score with a backend score.** The dimensions and
weights differ.

You get two things in chat, never in the report:

- **Scoring Worksheet** — the full arithmetic, per dimension.
- **Check these before sending the report** — every Low-confidence finding
  (it is in the report at full weight) and every question that could not be
  decided from the repo. Confirm or remove each one before the report goes
  out.

The report never shows weights or formulas.

## Optional checks (not scored)

- **Configuration & Tooling Compliance** — a Present/Missing table of 17
  standard practices: error monitoring, SonarQube, ESLint, accessibility checks,
  Prettier, strict TypeScript, unit and E2E tests, coverage, pre-commit hooks,
  bundle budgets, performance tracking, Storybook, env validation, CI/CD, README
  and AI instruction file.
- **AI Tooling Readiness** — a 0–4 level for how far AI coding tools are wired
  into the project. Same checklist as the backend plugin.

To use your own list, name its path when answering, for example
`Yes, use ./audit-config/client-checklist.json`. A missing or invalid custom
file stops the run. Schemas are in
`agents/frontend-code-audit-generator.md` under "Checklist File Schema".

## How the report is built

The agent investigates and writes JSON; scripts do everything mechanical:

| File | Does |
|---|---|
| `scripts/checklist.mjs` | Evaluates the Configuration & Tooling and AI Readiness checklists, and assigns the AI Readiness level |
| `scripts/score.mjs` | Validates the findings, computes every score, prints the worksheet and the check-before-sending list |
| `scripts/build-report.mjs` | Fills `templates/report.html` with the data, recomputing scores with the same code |
| `templates/report.html` | The fixed report: branding, light/dark themes, print styles, editable header fields |
| `templates/BRANDING.md` | The visual spec, for anyone changing the template |

So the same findings always produce the same numbers and the same-looking
report. Working files go in a temporary directory; the only file written to the
audited repo is the report. PDF export uses the browser's print dialog, with no
external libraries.

Run the scripts directly to check a change (each prints its usage at the top of
the file), for example
`node scripts/score.mjs --findings findings.json`.

## Limits

- **Static audit.** It reads code and never installs, builds or runs the app. It
  does not measure Core Web Vitals, Lighthouse scores or bundle sizes; it
  reports the risks visible in code.
- **Accessibility findings are not a WCAG conformance claim.** Conformance needs
  manual and assistive-technology testing.
- **The API is out of scope** unless it lives in the app, such as Next.js Server
  Actions and Route Handlers.
- **Headers set at a CDN or host may not be visible.** Such findings are flagged
  for confirmation.
- **Known vulnerabilities** are reported only when an advisory was checked
  during the run.
- **Framework support dates** in the agent were checked in December 2026. Review
  them when a new Angular or Next.js major ships.
- **Read the report before sending it.** You own what goes out under Simform
  branding. Check the worksheet and the flagged findings, and treat reports as
  confidential.
