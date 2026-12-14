# Supersafe Skills

[![skills.sh](https://skills.sh/b/supersafe-hq/skills)](https://skills.sh/supersafe-hq/skills)

The open-source agent skills and plugins we use every day to build [Supersafe](https://supersafe.com).

Small, focused, and composable. Each skill fixes one recurring failure mode we hit while building real software with AI agents: aiming too small, losing track of parallel work, shipping sloppy docs, shipping sluggish UI motion, or burning quota and prompt cache blind.

Built and maintained by **[Supersafe](https://supersafe.com)**. MIT licensed — fork them, hack on them, and make them yours.

---

## Installation (30-second setup)

A plugin updates itself. [skills.sh](https://skills.sh/supersafe-hq/skills) (`npx skills`) copies editable files into your project so you control when to pull updates. Pick one method per agent so you don't install every skill twice.

<details>
<summary><strong>Claude Code</strong></summary>

Install the skills plugin:

```bash
claude plugin marketplace add supersafe-hq/skills
claude plugin install supersafe-skills@supersafe
```

Want the live usage, context, and prompt-cache bar above your Claude Code prompt too? Install the companion Claude Code plugin:

```bash
claude plugin install usage-band@supersafe
```

</details>

<details>
<summary><strong>Codex</strong></summary>

```bash
codex plugin marketplace add supersafe-hq/skills
codex plugin add supersafe-skills@supersafe
```

To enable the interactive side panel for [`codex-usage-band`](./skills/codex-usage-band/README.md), see its one-line MCP setup.

</details>

<details>
<summary><strong>GitHub Copilot</strong> (CLI and VS Code)</summary>

```bash
copilot plugin marketplace add supersafe-hq/skills
copilot plugin install supersafe-skills@supersafe
```

In VS Code, run **Chat: Install Plugin From Source** and enter `https://github.com/supersafe-hq/skills`.

</details>

<details>
<summary><strong>Gemini CLI</strong> (manual updates)</summary>

```bash
gemini skills install https://github.com/supersafe-hq/skills.git --path skills
```

Re-run the command to update.

</details>

<details>
<summary><strong>Any other agent, or editable local copies</strong> (Cursor, Grok, OpenCode, Windsurf, etc.)</summary>

```bash
npx skills@latest add supersafe-hq/skills
```

Or install a single skill:

```bash
npx skills@latest add supersafe-hq/skills --skill amplify-ambition
```

To pin an exact commit for team repos (`skills-lock.json` records the commit):

```bash
npx skills@1.10.1 add https://github.com/supersafe-hq/skills/tree/<full-sha>/skills/amplify-ambition --copy
```

</details>

---

## Why these skills exist

### Push past outdated ceilings — [`/amplify-ambition`](./skills/amplify-ambition/SKILL.md)

Most plans are kept small by an assumption nobody has tested: an outdated cost, a habit, a fear, or someone else's standard. `/amplify-ambition` works on any product, whether you ship software, build hardware, make furniture, or sell hats. It questions who the product is for, what those customers value, and how it is designed and engineered. It also works on the rest of life, such as your health, a skill you are learning, or your family's routines. It grounds itself in whatever evidence exists, such as a repo, issues, agent session logs, sales records, or notes, and asks one or two factual questions when there is a gap. Then it runs a tight, one-card-at-a-time coaching interview. Each card pairs a bold outcome with one doable step just past what you have already tried. You can push any card further, track up to three, and take the first step before the session ends. Tracked targets go into your issue tracker when one applies, and into a closing brief when none does.

### Know what can start in parallel right now — [`/whats-next`](./skills/whats-next/SKILL.md)

When multiple people and agents work on a Linear project, the bottleneck isn't writing code — it's knowing which unblocked tickets can run side by side without colliding. `/whats-next` reads live Linear issues and open GitHub pull requests and gives you one crisp frontier report: **Start now (in parallel)**, **Already running**, **Waiting**, and **Loose ends**.

### Keep documentation sharp — [`doc-review`](./skills/doc-review/SKILL.md)

Scores and ranks Markdown pages across ten concrete criteria (orientation speed, scope and ownership, evidence framing, verified local links, representation mix, decision usefulness), flags anything under `8.0` as critical, and records the latest score in a hidden HTML comment so doc health stays tracked in Git.

### Ship crisp UI motion — [`ui-motion`](./skills/ui-motion/SKILL.md)

An opinionated interaction and animation standard for web apps: strong ease-out curves, a 300ms hard cap on interactive UI, zero animation on high-frequency keyboard shortcuts, real-world physics (`scale(0.95)` floor, `scale(0.97)` press), interruptible gestures, GPU-only properties, `prefers-reduced-motion`, and a pre-ship checklist.

### Watch your quota, context, and cache — [`codex-usage-band`](./skills/codex-usage-band/README.md) & [`usage-band`](./claude-plugins/usage-band/README.md)

Stop guessing when your context is degrading or whether your prompt cache is still warm.
- **`codex-usage-band`** (Codex skill): opens a live side panel or prints a chat report of 5-hour/7-day quota, context token health, cache warmth, and next-message cost estimates using pure Python stdlib.
- **`usage-band`** (Claude Code plugin): renders a live two-column status band directly above the Claude Code prompt in terminal, desktop, and IDE extensions — click `context` to queue `/compact`, or click `usage` / `cache` to inspect pace and re-cache costs.

---

## Reference

Skills split along one axis: who invokes them. **User-invoked** skills (`disable-model-invocation: true`) run only when you explicitly call them; they orchestrate interactive sessions. **Model-invoked** skills can be invoked by you *or* reached for automatically by the agent when the task fits.

### User-invoked skills

| Skill | What it does |
| --- | --- |
| [`/amplify-ambition`](./skills/amplify-ambition/SKILL.md) | Grounded coaching interview for any product, project, or area of life that exposes outdated ceilings and turns up to three frontier ideas into tracked ambitions. |
| [`/whats-next`](./skills/whats-next/SKILL.md) | Live frontier report for a Linear project + GitHub PRs: what can start in parallel now, what collides, what's running, and what's waiting. |

### Model-invoked skills

| Skill | What it does |
| --- | --- |
| [`doc-review`](./skills/doc-review/SKILL.md) | Score and rank Markdown docs on 10 criteria, diagnose the biggest weakness, and record hidden HTML-comment review metadata. |
| [`ui-motion`](./skills/ui-motion/SKILL.md) | Enforce crisp UI motion and interaction rules (easing tokens, ≤300ms cap, physics, interruptible gestures, reduced motion, pre-ship checklist). |
| [`codex-usage-band`](./skills/codex-usage-band/SKILL.md) | Open the Codex Usage Band side panel or print a chat report of quota, context size, cache warmth, and next-message cost estimates (Codex only). |

### Claude Code plugins

| Plugin | What it does |
| --- | --- |
| [`usage-band`](./claude-plugins/usage-band/README.md) | Live status band above the Claude Code prompt with 5h/7d usage, context health + one-click `/compact`, and prompt cache countdown + cost estimates. |

---

## Built by Supersafe

If these skills help you ship faster with AI agents, check out what we're building at **[supersafe.com](https://supersafe.com)**.
