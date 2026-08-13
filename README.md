# Simform Claude Tools

Claude Code plugin marketplace built and maintained by Simform engineering
teams.

## Plugins

| Plugin | What it does |
|---|---|
| [`backend-code-audit`](plugins/backend-code-audit) | Audits a Node.js backend repo (Express / NestJS / Fastify) and generates a client-ready, interactive, PDF-exportable HTML audit report. |

## Install

Run these two commands inside Claude Code (any project — the plugin works
repo-independently once installed):

```
/plugin marketplace add vishwesh-chotaliya-simform/simform-claude-tools
/plugin install backend-code-audit@simform-tools
```

Then restart Claude Code, or run `/plugin` to confirm it's enabled.

Open any backend repo and run `/audit` to generate a report.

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
    "backend-code-audit@simform-tools": true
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
```

### Set your whole team up in a specific project

Commit this to the repo's `.claude/settings.json` and teammates get the
marketplace, the plugin, and auto-update together:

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
    "backend-code-audit@simform-tools": true
  }
}
```

On first open they're prompted to install (the folder must be trusted);
after that it stays current on its own. Drop `enabledPlugins` if you want
them prompted about the marketplace but left to choose the plugin.

## Manual install (no plugin system)

Copy the plugin directory to `~/.claude/`, preserving the folder layout so the
agent can still find its bundled checklists:

```bash
git clone git@github.com:vishwesh-chotaliya-simform/simform-claude-tools.git
mkdir -p ~/.claude/agents ~/.claude/commands ~/.claude/checklists
cp simform-claude-tools/plugins/backend-code-audit/agents/*.md ~/.claude/agents/
cp simform-claude-tools/plugins/backend-code-audit/commands/*.md ~/.claude/commands/
cp simform-claude-tools/plugins/backend-code-audit/checklists/*.json ~/.claude/checklists/
```

The agent resolves its bundled checklists from `${CLAUDE_PLUGIN_ROOT}` first
and falls back to `~/.claude/checklists/` — so the paths above are the
supported manual layout. You will not get automatic updates this way.

Copy `commands/` too, not just `agents/`: the `/audit` command is what asks
the three scoping questions, since `AskUserQuestion` is unavailable inside
subagents. Without it the agent has no way to collect them and will stop to
ask for them in prose instead.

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
