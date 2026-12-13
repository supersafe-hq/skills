---
name: codex-usage-band
description: Open the Usage Band side panel for the active Codex chat or report its recorded quota, context size, and prompt cache hits.
---

# Codex usage band

## Report in chat

For `$codex-usage-band report` or a request for usage in chat, run `python3 -B <skill-directory>/scripts/usage.py` and report its output. Add `--details` for quota pace at the time of the recorded reading. The script selects the current local thread via `CODEX_THREAD_ID`. If the user names another local thread, pass its UUID with `--thread`. A cloud or remote chat needs access to its host's session log.

## Open the panel

For `$codex-usage-band` with no arguments, or a request to show the panel, open Usage Band for the active chat.

1. If the `open_usage_band` MCP tool is available, call it with the current `CODEX_THREAD_ID` and check that the panel shows readings. A successful tool reply confirms the telemetry read. The panel still needs to be visible.
2. If the panel has not opened and the in-app browser shares the chat's host, run `python3 -B <skill-directory>/scripts/panel.py --web`. It reads `CODEX_THREAD_ID` automatically. Pass a chat ID only for a different local chat or when the environment lacks one. Open the printed loopback URL in the in-app browser beside the chat, verify that the readings render, and keep the process running while the panel is in use.
3. If the UI is unavailable but the chat's session log is readable, give the report in chat.

After loading the panel, keep the reply brief. Give a table in chat when the user asks for one or when the panel fails.

Use the timestamps to distinguish recorded usage from live account limits. If the user needs a live quota reading, use the [Codex usage dashboard](https://chatgpt.com/codex/settings/usage). The panel estimates next-message costs by replaying the last request's token counts at published Standard rates. Cache expiry and the actual next-message charge remain unknown.

For manual compaction, use the client's own control, such as `/compact` in the Codex CLI. The skill reads telemetry. See [the README](README.md) for setup and how to interpret the readings.
