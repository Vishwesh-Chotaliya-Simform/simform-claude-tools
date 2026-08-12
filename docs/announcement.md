# Announcement drafts

Copy-paste ready. Both say the same thing — the Slack one is trimmed for a
channel message, the Teams one is formatted for a channel post with a subject
line.

---

## Slack version

> Paste as-is. Slack renders `*bold*` with single asterisks, so the formatting
> below is already Slack-flavored. Replace the repo URL if you name it
> differently.

🔍 *Backend Code Audit Generator — now installable in Claude Code*

I've packaged the backend audit agent we've been using into a Claude Code plugin, so anyone can run it on any Node.js repo without copying files around.

*What it does*
Point it at a Node.js backend (Express / NestJS / Fastify) and it produces a client-ready interactive HTML audit report — health scores, evidence-backed findings with exact `file:line` references, a prioritized fix roadmap, and effort estimates. Exports straight to PDF. Useful for pre-sales audits, technical due diligence, and internal codebase health checks.

It auto-detects the stack (framework, DBs, infra) — no manual setup. You pick a depth level (Low / Medium / High) and optionally two extra checks: a config & tooling compliance checklist (Sentry, ESLint, Prettier, logger, tests, CI/CD, Swagger…) and an AI tooling readiness level.

*Install* — two commands inside Claude Code:
```
/plugin marketplace add simform-git/simform-claude-tools
/plugin install backend-code-audit@simform-tools
```

*Then* open any backend repo and say: `Audit this backend codebase and generate the audit report.`

⚠️ *One setup note* — the repo is private. If you push to `simform-git` over SSH it just works. If you use HTTPS/`gh`, run `gh auth setup-git` and set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` first. Full details in the repo README.

Docs: https://github.com/simform-git/simform-claude-tools

Feedback and PRs welcome — especially if you want a custom compliance checklist for your project or department, that's already supported.

---

## Teams channel post version

> Use "Post" (not a reply) so the subject line renders. Teams supports the
> markdown below in the rich-text editor.

**Subject:** Backend Code Audit Generator — now installable as a Claude Code plugin

Hi all 👋

I've packaged the backend audit agent we've been using into a **Claude Code plugin**, so anyone can run it on any Node.js repo without copying files around.

**What it does**

Point it at a Node.js backend (Express / NestJS / Fastify) and it produces a client-ready interactive HTML audit report:

- Health scores across 5 dimensions
- Evidence-backed findings with exact `file:line` references
- Prioritized fix roadmap (Now / Short-term / Medium-term / Long-term)
- Effort estimates and an investment summary
- One self-contained HTML file, exports straight to PDF

Good for pre-sales audits, technical due diligence, and internal codebase health checks.

It auto-detects the stack (framework, databases, infra) — no manual setup. You choose a depth level (Low / Medium / High) and can optionally enable two extra checks:

- **Config & tooling compliance** — Sentry, ESLint, Prettier, structured logger, tests + coverage, CI/CD, Swagger/OpenAPI, README
- **AI tooling readiness level** — how far the project has wired AI coding-agent tooling into its workflow (graded 0–4)

**Install** — two commands inside Claude Code:

```
/plugin marketplace add simform-git/simform-claude-tools
/plugin install backend-code-audit@simform-tools
```

Then open any backend repo and say: *"Audit this backend codebase and generate the audit report."*

**One setup note ⚠️** — the repo is private, so Claude Code needs git access to it. If you already push to `simform-git` over SSH, it works as-is. If you use HTTPS or the `gh` CLI, run `gh auth setup-git` and set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1` before installing. Full details in the README.

**Repo & docs:** https://github.com/simform-git/simform-claude-tools

Feedback and PRs welcome — if your project or department needs its own compliance checklist, that's already supported, just point the agent at your own JSON.

---

## Short follow-up / reminder message

For a nudge a week later, or for a different channel.

> Reminder: the Backend Code Audit Generator is available as a Claude Code plugin. Two commands to install, then it generates a full PDF-ready audit report for any Node.js backend repo. `/plugin marketplace add simform-git/simform-claude-tools` → `/plugin install backend-code-audit@simform-tools`. Details: https://github.com/simform-git/simform-claude-tools
