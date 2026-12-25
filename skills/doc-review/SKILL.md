---
name: doc-review
description: Score and rank Markdown documentation pages, diagnose the largest weakness, recommend the highest-impact improvements, and record the latest review as hidden page metadata. Use when asked to review, rank, score, or assess documentation quality. Do not use for an ordinary edit without a quality assessment.
---

# Doc Review

Review documentation as a reader and as the person who must use the page to make a decision. Read the full target page and the local documentation rules before scoring. Read only the linked or neighboring pages needed to check ownership, group fit, terminology, contradictions, and navigation.

## Scoring

Score every target page on these ten equal-weight criteria. Use one decimal place. The total is their arithmetic mean, rounded to one decimal place.

1. **Purpose and audience fit.** The page has one clear job and addresses the intended reader at the right level.
2. **Orientation speed.** The opening quickly establishes the page's question, scope, boundaries, and the reader's next move.
3. **Information architecture and navigation.** Headings, sequence, and links make the page easy to scan, retrieve, and continue from. Score link placement and relevance here, not whether a target resolves.
4. **Scope and ownership.** The page owns its subject without duplicating, contradicting, or taking responsibility from its neighboring pages or authoritative sources. It belongs in its parent or folder, and its job and position advance that group's story.
5. **Readability.** Prose, terminology, examples, and paragraph shape let the intended reader understand the material without unnecessary effort.
6. **Internal accuracy and consistency.** Definitions, formulas, units, examples, names, and statements agree with each other and with local authoritative contracts.
7. **Evidence and claim framing.** Material factual claims name adequate sources, dates, scope, assumptions, and methods. This is distinct from internal consistency.
8. **Link and anchor hygiene.** Local Markdown targets and heading anchors resolve. This is a mechanical check, distinct from navigation quality.
9. **Decision usefulness.** The page gives its reader enough information to make the decision or take the action the page exists to support.
10. **Representation mix.** The page offers more than one way in, matched to what its subject needs: prose alongside a figure, a table, a worked example, or a callout carrying the rule the page rests on. A single unbroken modality leaves the reader to rebuild every structure from sentences.

An 8.0 means the page is sound and useful for its stated job. Any score below 8.0 is **CRITICAL**. Say which criterion is critical, why it is below the low-watermark, and put its fix ahead of non-critical improvements.

Score link and anchor hygiene from actual checks of local Markdown targets and heading anchors. Do not award a perfect score from visual inspection. Treat external links as unverified unless the user asks to validate them.

Score representation mix against what the subject needs, not against a quota. Count a representation only where it carries load the others do not: a figure that redraws the prose, or a table whose cells are sentences, gives the reader a second thing to read rather than a second way in, so score it as absent and say so. Structure suggests its own form. A process, a boundary, or a set of relations wants a figure; a comparison across axes wants a table; a procedure wants a worked example; a rule the whole page depends on wants a callout. Calibrate to the page's job, since a reference lookup is legitimately table-first and a short how-to can be complete with prose and one example. The case that scores low is a long explanation carried entirely by paragraphs. When recommending a new figure, follow the repository's diagram rules.

Assess factual claims separately from prose. Reduce internal accuracy and consistency, scope and ownership, or evidence and claim framing when claims lack sources, dates, scope, or a stated method, and when a page conflicts with an authoritative local contract.

In a repository that governs behavior through product rules, a page describing expected behavior is accurate when it agrees with the governing rule, not when it agrees with the code or with narrative engineering detail. A rule whose tests do not yet pass is aspirational rather than wrong, so do not reduce a score for describing behavior that has no implementation. Reduce it when the page contradicts the rule, or when it restates behavior a product rule already owns.

## Review output

For each page, provide the rank, total, and all ten criterion scores. Then state:

* **Main issue:** the one issue with the greatest negative effect on the score.
* **Top recommendations:** up to three changes, ranked by expected effect on the lowest criteria. Name the criterion each recommendation improves.

Keep recommendations concrete. Do not invent score gains or recommend broader work that the page does not need.

## Writing quality

Before writing review prose, including `main_issue` and recommendations, use the `unslop-text` or `unslop` skill when available. Apply it to the assessment, not the page under review: keep the finding specific and evidence-based, use plain language, and remove generic or formulaic phrasing. Do not alter quoted source text or turn uncertainty into certainty.

## Hidden review metadata

Every task that produces a page ranking must also write or update one review marker in each ranked Markdown page, unless the user explicitly asks for a read-only review. The marker records the latest total, review date, critical status, and brief main issue.

Place it immediately after YAML front matter. If the page has no front matter, place it before the H1. Use an HTML comment, never unsupported front-matter keys:

```md
<!-- doc-review
score: 8.6
reviewed_on: 2026-08-20
critical: false
main_issue: "Important market claims lack dated sources."
-->
```

Use the current local date in ISO 8601 format. Replace an existing `doc-review` comment instead of adding another. Keep `main_issue` short and specific. HTML comments remain in source control but do not appear on the rendered page.

When marking pages, preserve existing author changes and make no content edits beyond the review marker unless the user separately asks for them. Follow repository branching and documentation rules before changing repository files.

## Boundaries

Do not treat the review score as proof that financial, legal, scientific, or other external claims are true. Verify them only when the user requests validation or when the claim must be checked to answer the review. Do not create a rating marker for a page that was not scored.
