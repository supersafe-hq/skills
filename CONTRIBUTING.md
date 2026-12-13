# Contributing

Thanks for helping improve Supersafe's open-source skills.

## Before opening a pull request

1. Keep skills generic enough for any team or repo to use without private config.
2. Add any new skill under `skills/<skill-name>/SKILL.md`, with frontmatter `name` matching the folder name, and register `"./skills/<skill-name>"` in `.claude-plugin/plugin.json`.
3. Update `README.md` so the new skill appears in the reference table.
4. Run all checks locally:

```bash
npm install
npm run check
```

If you edit `claude-plugins/usage-band`, also validate and test it with Claude Code:

```bash
claude plugin validate ./claude-plugins/usage-band
claude plugin test ./claude-plugins/usage-band
```

## Versioning

Bump `version` in `package.json` and run `npm run sync-plugin-version` so the plugin and marketplace manifests stay in sync.
