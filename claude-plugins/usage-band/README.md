# Usage Band (Claude Code Plugin)

A Claude Code plugin that renders a live status band above the prompt in the Claude Code terminal, desktop app, and IDE extensions.

It shows:
- **5-hour and 7-day usage limits**, pace health, and reset countdowns (click `usage` for details)
- **Context window size** with token-based health coloring: green below 120K, yellow 120K–160K, red above 160K (click `context` to queue `/compact`)
- **Prompt cache warmth** (5-minute or 1-hour TTL countdown) and estimated next-message cost across models (click `cache` for details)

Using Codex instead? See [Codex Usage Band](../../skills/codex-usage-band/README.md).

## Install

In a Claude Code terminal session:

```text
/plugin install usage-band --marketplace supersafe-hq/skills
```

Or from your shell:

```bash
claude plugin marketplace add supersafe-hq/skills
claude plugin install usage-band@supersafe
```

In the Claude Code desktop app: click **+** next to the prompt box → **Plugins** → add marketplace `supersafe-hq/skills` → install `usage-band`.

## Develop and test

```bash
claude --plugin-dir ./claude-plugins/usage-band
claude plugin validate ./claude-plugins/usage-band
claude plugin test ./claude-plugins/usage-band
```
