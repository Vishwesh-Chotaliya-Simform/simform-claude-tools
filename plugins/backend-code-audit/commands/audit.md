---
description: Run a backend code audit and generate the client-ready HTML report
argument-hint: "[repo path or GitHub URL — defaults to the current repo]"
---

Run a backend code audit on **$ARGUMENTS** (if that is empty, audit the current
working directory).

You are running in the main conversation thread. This matters: the three intake
questions below **must** be resolved here, because `AskUserQuestion` is not
available inside subagents — the audit agent physically cannot ask them itself,
and if it is spawned without them it will stop rather than guess.

## Step 1 — resolve the three intake answers

For each of the three, first check whether the user's invocation already states
it (e.g. `/audit ../api --low --no-ai-readiness`). Ask only about the ones not
already answered. If all three were stated, skip straight to Step 2.

Ask the outstanding ones in a **single `AskUserQuestion` call** — it accepts up
to four questions at once, so this is one prompt, not three round trips:

1. **Audit Level** — offer as `Low (Recommended)` / `Medium` / `High`, in that
   order, so Low is the pre-selected first option. Controls how many questions
   per category run. Describe the trade-off: Low checks only each category's
   highest-value questions and is the fastest; High is exhaustive but slow on a
   large repo.
2. **Configuration & Tooling Compliance** — `Yes` / `No`. Checks for Sentry,
   ESLint, Prettier, structured logger, tests + coverage, CI/CD,
   Swagger/OpenAPI, README. When Yes, its results become a visible report
   section.
3. **AI Tooling Readiness Level** — `Yes` / `No`. Grades 0–4 how far the project
   has wired AI coding-agent tooling (skills, subagents, slash commands, MCP,
   hooks) into its workflow. Independent of the other two.

Do not add `None` or `Other` options — `AskUserQuestion` already supplies a Skip
button and a free-text box. If the user picks Skip or gives no usable answer,
ask once more in plain text; **do not** substitute a default. These three
answers are the entire point of this command.

Both toggles default to their bundled checklist. Only if the user names a custom
JSON path in their free-text answer should you pass one through.

## Step 2 — collect report metadata

The report header needs Project Name, Client Name, and Department. Infer what
you can from the repo (directory name, `package.json` `name`, git remote) and
state your inferences to the user as you go — do not interrogate them for
fields you can reasonably derive. These are editable in the generated report, so
a sensible inference beats a blocking question.

## Step 3 — delegate to the audit agent

Spawn the `backend-code-audit-generator` subagent (plugin-namespaced as
`backend-code-audit:backend-code-audit-generator`) with a prompt in exactly the
`AUDIT REQUEST` shape the agent's "Input Format" section defines, with all three
answers already filled in:

```
AUDIT REQUEST
==============

PROJECT INFORMATION:
  - Project Name: <resolved>
  - Client Name: <resolved>
  - Department: <resolved>

CODE LOCATION:
  - Local Path: <absolute path>        (or GitHub URL: <url>)

AUDIT SCOPE:
  - Audit Level: <Low|Medium|High>
  - Configuration & Tooling Compliance: <Yes|No><, checklist: path if custom>
  - AI Tooling Readiness Level: <Yes|No><, checklist: path if custom>
```

Because all three are explicitly stated, the agent takes them as given and does
not re-ask — that is the documented exception in its Phase 1.

## Step 4 — report where the file landed

The agent writes the report to
`<audited repo root>/audit-reports/<ProjectName>_Audit_Report.html`. Relay that
absolute path to the user when the agent returns, and mention they may want to
gitignore `audit-reports/` if the report should not be committed.
