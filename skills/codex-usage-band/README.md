# Codex Usage Band

This is the Codex port of [Supersafe's Claude Code Usage Band](../../claude-plugins/usage-band/). The Codex panel opens beside the chat and refreshes every 30 seconds. It reads recorded telemetry for one chat on the host that ran it.

## Set up

Install the skill on a Mac or Linux host running Codex (see the [repo README](../../README.md#installation-30-second-setup)):

```sh
npx skills@latest add supersafe-hq/skills --skill codex-usage-band -a codex
```

The scripts need Python 3 and use only its standard library.

To register the optional MCP server, run this once on the Codex host, then restart Codex desktop.

```sh
codex mcp add codex-usage-band -- python3 -B "$HOME/.agents/skills/codex-usage-band/scripts/panel.py"
```

If Codex cannot find `python3`, use its absolute path in that command. Without an MCP panel, Codex can open the same UI using a loopback server when the browser and the chat share a host. For a remote chat, the report runs wherever the chat's session log is readable.

## Use it

| In the Codex composer | Result |
| --- | --- |
| `$codex-usage-band` | Open the side panel for the active chat. |
| `$codex-usage-band report` | Print recorded quota, context, and cache hits in the chat. |

When Codex lists **Usage Band** as a conversation panel, select it directly to open it without a model turn. The panel uses the chat ID supplied by Codex. The quota and context show no readings until Codex records the first request. Sending either skill invocation in the composer starts a model turn. Once the band is in the chat, use the diagonal arrows beside **Hide Usage Band** to expand it or select its header to reopen it. These controls and the 30-second refresh run without a model turn.

Select **5h**, **7d**, **Context**, or **Cache** in the panel to jump to the matching section in **Reading details**. To compact, run `/compact` in the Codex composer. Use the [Codex usage dashboard](https://chatgpt.com/codex/settings/usage) for live account limits.

## Decide when to act

Quota bars show the percentage consumed and the time until reset. The context bar is green below 120K tokens, yellow from 120K through 160K, and red above 160K. The fill measures the share of the model's context window. The color flags the amount of history you're carrying.

Cache warmth describes the last recorded request. **Warm** means it had some cache hits, **cold** means it had zero, and **unknown** means no measurement is available. Cache expiry and remaining lifetime stay blank when telemetry provides neither. Idle time incurs no token charges.

Next-message dollar amounts replay the last request's token counts at published Standard API rates. The last measured model uses its recorded cache hits. Other models assume a cold cache. In **Reading details**, compare the warm and cold estimates for the current model and look for the cold input size that would match the cached estimate. That comparison assumes the same output size and excludes the compaction request itself.

| What the panel shows | What to consider |
| --- | --- |
| 90K context with room in both quotas | Continue if the session is answering well and the next request is worth its estimated cost. |
| 145K context and climbing | Identify what the next step needs so you can compact or hand off when the history outgrows the task. |
| 165K context, even with a warm cache | Compact if the same chat needs to continue. Start a fresh chat with a short handoff if the next task needs little of the history. |
| 90K context and a cold estimate above your budget | Use the cold estimate to decide whether a shorter history or a different model would be worthwhile. |
| Quota near its limit | Check the reset time and confirm the live limit before starting a long run. |
| Quota or cache reading missing | Use the live usage dashboard for quota. Budget against the cold estimate if one is available. |

When a different model could do the work, compare its task-level quality and cost before changing models. [Artificial Analysis Codex results](https://artificialanalysis.ai/agents/coding-agents/codex) · [Benchmark methodology](https://artificialanalysis.ai/methodology/coding-agents-benchmarking/)

## Maintain the skill

[`SKILL.md`](SKILL.md) defines how agents route the two invocations. `scripts/usage.py` reads Codex session logs and formats the report. `scripts/panel.py` serves an MCP App over stdio or the panel over a loopback URL. `scripts/panel.html` renders the same readings in both modes. Keep both launch paths read-only and keep the loopback server scoped to one chat.
