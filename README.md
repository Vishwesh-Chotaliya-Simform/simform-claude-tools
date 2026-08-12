# Simform Claude Tools

Internal Claude Code plugin marketplace for Simform engineering teams.

> **Internal use only.** This repository is private and its contents —
> including audit methodology, checklists, and Simform branding assets — are
> not for distribution outside Simform.

## Plugins

| Plugin | What it does |
|---|---|
| [`backend-code-audit`](plugins/backend-code-audit) | Audits a Node.js backend repo (Express / NestJS / Fastify) and generates a client-ready, interactive, PDF-exportable HTML audit report. |

## Install

Run these two commands inside Claude Code (any project — the plugin works
repo-independently once installed):

```
/plugin marketplace add simform-git/simform-claude-tools
/plugin install backend-code-audit@simform-tools
```

Then restart Claude Code, or run `/plugin` to confirm it's enabled.

### One-time setup for private-repo access

This repo is private, so Claude Code needs git credentials to clone it.
`owner/repo` shorthand clones over **SSH by default**.

**If you already push to `simform-git` over SSH** — nothing to do, it just
works.

**If you use HTTPS / the `gh` CLI**, run these once before installing:

```bash
gh auth login          # if you haven't already
gh auth setup-git
export CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1   # add to your ~/.bashrc or ~/.zshrc
```

Optionally also set `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE=1`. Claude
Code's background auto-update disables credential helpers when it pulls, so
for a private marketplace that pull can fail and trigger a full re-clone; this
setting keeps your working copy instead. Manual `/plugin marketplace update`
always uses your credentials and works regardless.

### Getting updates

```
/plugin marketplace update simform-tools
/plugin update backend-code-audit
```

### Auto-prompt your team in a specific project

To have teammates prompted to install this marketplace when they open a given
repo, add to that repo's `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "simform-tools": {
      "source": {
        "source": "github",
        "repo": "simform-git/simform-claude-tools"
      }
    }
  }
}
```

## Manual install (no plugin system)

Copy the plugin directory to `~/.claude/`, preserving the folder layout so the
agent can still find its bundled checklists:

```bash
git clone git@github.com:simform-git/simform-claude-tools.git
mkdir -p ~/.claude/agents ~/.claude/checklists
cp simform-claude-tools/plugins/backend-code-audit/agents/*.md ~/.claude/agents/
cp simform-claude-tools/plugins/backend-code-audit/checklists/*.json ~/.claude/checklists/
```

The agent resolves its bundled checklists from `${CLAUDE_PLUGIN_ROOT}` first
and falls back to `~/.claude/checklists/` — so the paths above are the
supported manual layout. You will not get automatic updates this way.

## Contributing

1. Branch off `main`.
2. Make your change under `plugins/<plugin-name>/`.
3. Bump `version` in **both** `plugins/<name>/.claude-plugin/plugin.json` and
   the matching entry in `.claude-plugin/marketplace.json` — the validator
   warns when they disagree, and users won't get the update without a bump.
4. Validate before pushing:
   ```bash
   claude plugin validate . --strict
   claude plugin validate ./plugins/backend-code-audit --strict
   ```
5. Open a PR.

## Adding a new plugin

Create `plugins/<name>/` with a `.claude-plugin/plugin.json` and whatever
components it ships (`agents/`, `skills/`, `commands/`, `hooks/`), then add an
entry to the `plugins` array in `.claude-plugin/marketplace.json`. Keep names
kebab-case.
