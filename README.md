# Simform Claude Tools

Claude Code plugin marketplace built and maintained by Simform engineering
teams.

## Plugins

| Plugin | What it does |
|---|---|
| [`backend-code-audit`](plugins/backend-code-audit) | Audits a Node.js backend repo (Express / NestJS / Fastify) and generates a client-ready, interactive, PDF-exportable HTML audit report. |
| [`frontend-code-audit`](plugins/frontend-code-audit) | Audits an Angular, React or Next.js codebase and generates the same style of report, with an added Accessibility score. |

## Install

Run these inside Claude Code (any project — the plugins work repo-independently
once installed). Install either plugin or both:

```
/plugin marketplace add vishwesh-chotaliya-simform/simform-claude-tools
/plugin install backend-code-audit@simform-tools
/plugin install frontend-code-audit@simform-tools
```

Then restart Claude Code, or run `/plugin` to confirm it's enabled.

Open a backend repo and run `/audit`, or a frontend repo and run
`/frontend-audit`, to generate a report.

### Getting updates

**Recommended — turn on auto-update once, then never think about it.** Add
`"autoUpdate": true` to the marketplace entry in your `~/.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "simform-tools": {
      "source": {
        "source": "github",
        "repo": "vishwesh-chotaliya-simform/simform-claude-tools"
      },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "backend-code-audit@simform-tools": true,
    "frontend-code-audit@simform-tools": true
  }
}
```

Claude Code then refreshes the marketplace in the background shortly after
each session starts (within ~10 minutes, randomized). The session you're in
keeps the version it launched with — run `/reload-plugins` to pick up a new
one immediately, or just restart.

Auto-update is **off by default** for third-party marketplaces like this one;
only Anthropic's official marketplace has it on out of the box. So each user
opts in themselves — there is nothing we can set in `marketplace.json` to
enable it on their behalf.

**Manual alternative**, if you'd rather control when updates land:

```
/plugin marketplace update simform-tools
/plugin update backend-code-audit
/plugin update frontend-code-audit
```

### Set your whole team up in a specific project

Commit this to the repo's `.claude/settings.json` and teammates get the
marketplace, the plugins, and auto-update together (keep only the ones the
project needs):

```json
{
  "extraKnownMarketplaces": {
    "simform-tools": {
      "source": {
        "source": "github",
        "repo": "vishwesh-chotaliya-simform/simform-claude-tools"
      },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "backend-code-audit@simform-tools": true,
    "frontend-code-audit@simform-tools": true
  }
}
```

On first open they're prompted to install (the folder must be trusted);
after that it stays current on its own. Drop `enabledPlugins` if you want
them prompted about the marketplace but left to choose the plugin.

## Manual install (no plugin system)

Copy the plugin directories to `~/.claude/`, preserving the folder layout so the
agent can still find its bundled checklists:

```bash
git clone git@github.com:vishwesh-chotaliya-simform/simform-claude-tools.git
mkdir -p ~/.claude/agents ~/.claude/commands ~/.claude/checklists
cp simform-claude-tools/plugins/backend-code-audit/agents/*.md ~/.claude/agents/
cp simform-claude-tools/plugins/backend-code-audit/commands/*.md ~/.claude/commands/
cp simform-claude-tools/plugins/backend-code-audit/checklists/*.json ~/.claude/checklists/

cp simform-claude-tools/plugins/frontend-code-audit/agents/*.md ~/.claude/agents/
cp simform-claude-tools/plugins/frontend-code-audit/commands/*.md ~/.claude/commands/
cp -R simform-claude-tools/plugins/frontend-code-audit ~/.claude/frontend-code-audit
```

The backend agent resolves its bundled checklists from `${CLAUDE_PLUGIN_ROOT}`
first and falls back to `~/.claude/checklists/`. The frontend agent also needs
its scripts and report template, so it falls back to the whole plugin folder
at `~/.claude/frontend-code-audit/`. These are the supported manual layouts.
You will not get automatic updates this way.

Copy `commands/` too, not just `agents/`: the `/audit` and `/frontend-audit`
commands are what ask the scoping questions, since `AskUserQuestion` is
unavailable inside subagents. Without them the agents have no way to collect
the answers and will stop to ask for them in prose instead.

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
   claude plugin validate ./plugins/frontend-code-audit --strict
   ```
5. Open a PR.

## Adding a new plugin

Create `plugins/<name>/` with a `.claude-plugin/plugin.json` and whatever
components it ships (`agents/`, `skills/`, `commands/`, `hooks/`), then add an
entry to the `plugins` array in `.claude-plugin/marketplace.json`. Keep names
kebab-case.
