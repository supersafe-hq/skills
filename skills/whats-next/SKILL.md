---
name: whats-next
description: 'Report the frontier of a Linear project as tables: what can start now in parallel, what collides, what is already running, and what waits and on what.'
argument-hint: "Linear project name"
disable-model-invocation: true
---

# What's next

Report the **frontier** of one Linear project: every item whose blockers are all finished and that nobody has picked up. The reader uses the report to decide what to start, so every row comes from a read made in this turn. Work moves between checks, and an earlier report in the thread is only the baseline for "what changed".

This skill is read only. Something that looks wrong, such as a parent that should be closed, goes under loose ends for the reader to decide.

## The project

Use the project the user names, or the one the session is already about. With neither, ask which project, and ask nothing else.

Check the repo's `AGENTS.md`, `README.md`, or Linear tool defaults for the workspace, team, and repositories linked to the project. Follow the pull requests linked on the issues to find any other repo.

## Read

Run these in parallel. If Linear or GitHub cannot be reached, say so and stop.

1. Every issue in the project that is not Done or Canceled, paged to the end: status, labels, parent, blocking relations, last update.
2. Issues that reached Done since the last report in this thread, or in the last two days on the first report.
3. Open pull requests in the project's repos: draft or ready, checks, conflicts, whether auto-merge is set, latest commits. Match each to its issues by the Linear issue identifier in its title, branch, or body.
4. Pull requests merged since the last report, and whether the release or deploy run after each one passed (when the repo runs one).

The read is done when every open issue has a place in the report and every open pull request is matched to an issue or listed as unmatched.

## Sort

Each open issue goes in exactly one place.

- **Start now:** on the frontier. A blocker finished on a branch but not merged to main is unfinished.
- **Already running:** status is Work in progress, or an open pull request covers it. Work in progress with no pull request and no update in a week is stale: list it under loose ends.
- **Waiting:** an unfinished item blocks it.

Give each Start now item the one step it needs:

| Step | When |
|---|---|
| Grill it, then write the spec | An idea, or an issue with no settled design |
| Break it into tickets | A finished spec with no child tickets |
| Implement | A ticket marked ready for implementation (for example, labeled `ready-for-agent` or `ready`) |
| Do it yourself | A step only a person can do, such as approving a release or running a manual step in production |

Then check which Start now items collide. Two items collide when they touch the same files, both add a database migration, or both bump the same version number or changelog. Colliding items run one at a time.

## Report

Open with one or two sentences on what changed since the last report. Then these sections in this order, leaving out any that is empty except the first:

1. **Start now, in parallel.** A table: Item, What it is, What to do, Who. Who is "You", "An agent", or "You and a grilling session". Under the table, one line on which items run side by side and which collide. When no item is ready for an agent, say so in one line.
2. **Already running, nothing to start.** A table: Item, State. Link the issue and its pull request. State covers draft or ready, the checks, and auto-merge.
3. **Waiting.** A table: Item, Waits for. Keep each chain in order so the reader sees what unlocks what. Items that become ready together share a row.
4. **Done since the last table.** A short list.
5. **Loose ends.** Parents still open with every child Done, stale Work in progress, failed release runs, and old tickets labeled ready that you could not confirm still apply.

Every issue and pull request is a full link. Write plain, short sentences that state what you read, and name anything you did not check. Put a doubt in the row it belongs to and deliver the report.
