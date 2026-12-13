# Supersafe Skills

Public source of truth for Supersafe's open-source agent skills and Claude Code plugins.

## Structure

- `skills/<name>/SKILL.md` — portable agent skills distributed via `npx skills`, `.claude-plugin/plugin.json`, and Gemini CLI.
- `claude-plugins/<name>/` — Claude Code plugins exposed in `.claude-plugin/marketplace.json`.
- `.claude-plugin/plugin.json` — root plugin manifest (`supersafe-skills`). Every folder under `skills/` must be listed here.
- `.claude-plugin/marketplace.json` — marketplace manifest (`supersafe`) exposing both `supersafe-skills` and `usage-band`.
- `scripts/check-frontmatter.mjs` — validates every `SKILL.md` YAML frontmatter with the `yaml` parser used by the `skills` CLI, checks folder-to-`name` parity, and verifies `.claude-plugin/plugin.json` completeness.
- `scripts/sync-plugin-version.mjs` — keeps `package.json`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and `claude-plugins/usage-band/.claude-plugin/plugin.json` versions aligned.

## Skill rules

- Keep every skill portable and vendor-neutral. Never hardcode private repo names, internal Linear workspaces, or machine-specific paths.
- Split skills cleanly by invocation:
  - **User-invoked** (`disable-model-invocation: true`) for interactive sessions or workflows that should only run when explicitly called.
  - **Model-invoked** (omit `disable-model-invocation`) for reusable standards and checklists an agent can apply automatically when relevant.
- Quote YAML frontmatter strings containing `: ` or YAML indicator characters.
- Run `npm run check` before opening a pull request. If changing `claude-plugins/usage-band`, also run `claude plugin validate ./claude-plugins/usage-band` and `claude plugin test ./claude-plugins/usage-band`.
- Keep prose plain and direct. Apply the `unslop` skill when available.
