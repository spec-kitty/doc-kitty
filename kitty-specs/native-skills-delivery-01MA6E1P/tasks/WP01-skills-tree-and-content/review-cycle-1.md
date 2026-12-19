---
affected_files: []
cycle_number: 1
mission_slug: native-skills-delivery-01MA6E1P
reproduction_command:
reviewed_at: '2026-12-19T10:17:20Z'
reviewer_agent: user
wp_id: WP01
---

# WP01 review — changes requested (reviewer-renata)

Scope checked: src/skills/{find,write,scaffold}/SKILL.md, agents/README.md, range fc77072..5ac5859.
Passing: tree moved with history (git mv), convert retired, agents/ holds only README.md, frontmatter is name+description,
no `node src/`/`../../`/`pnpm generate:`/`spec-kitty` commands, every `dockitty-*` is in src/package.json bin,
`/api/index.json`, `/api/pages/<id>.json`, `/api/scenarios.json` are in SURFACE_ROUTES, every linked path exists at v0.8.3,
vocabulary values (CANONICAL_REQUIRED, DEFAULT_INDEX_BASENAME) match, stale_after wording exact, scaffold 53 lines with
"summarises", provenance prefix present on all three, find 54 <= 55 and write 65 <= 65 lines. `indexBasename` and the optional
`@spec-kitty/doc-kitty-mcp` note are acceptable.

## Findings (fix these)

1. [MEDIUM] src/skills/doc-kitty-find/SKILL.md:22 — "Filter by `type`, `kind`, `tags`, `doc_status` and `agent.keywords`" against
   `/api/index.json` is not executable: index entries (`AgentRecordEntry`, src/lib/contract.ts:100) carry no keywords; the
   per-page payload `/api/pages/<id>.json` carries them as top-level `keywords` (contract.ts:270), and `agent.keywords` is the
   frontmatter spelling. Recommendation: filter the index by `type`, `kind`, `tags`, `doc_status`; read `keywords` from the page JSON
   (or grep frontmatter `agent.keywords`).

2. [MEDIUM] src/skills/doc-kitty-write/SKILL.md:46 and src/skills/doc-kitty-scaffold/SKILL.md:38 — "unquoted ... parses as a date and
   fails validation" is false: both validators coerce a YAML Date in `generated.at` (`stampAt`, src/lib/schema.ts:164-171,
   src/scripts/validate-frontmatter.mjs:157), and `dockitty-scaffold` itself writes `at:` unquoted (src/scripts/scaffold-meta.mjs).
   Recommendation: drop the false reason (keep the quotes as style if wanted, e.g. "quoted, as a string").

3. [LOW] src/skills/doc-kitty-scaffold/SKILL.md:26-40 — the stub example diverges from what the command it recommends writes
   (command: `generated.by: doc-kitty-scaffold/<version>`, `authors: [human:TODO-your-id]`, `okf_version: "0.2"` on index pages, UTC
   instant `updated`). An index stub following the example draws the validator advisory "index file is missing `okf_version`".
   Recommendation: say the example is for a hand-written stub, and add `okf_version: "0.2"` to the `kind: Hub` index case (or show the
   command's output shape).

4. [LOW] src/skills/doc-kitty-find/SKILL.md:19 — only the Astro option `indexBasename` is named; a project that sets the charter
   `sections.index_basename` isn't told. Recommendation: "(`indexBasename` in astro.config, or `index_basename` in the charter's sections)".

## Anti-pattern checklist
1 Dead code N/A (Markdown only). 2 Synthetic fixture N/A (no tests; WP02 gate). 3 Silent empty return N/A. 4 FR coverage N/A here —
automated checks are WP02's by plan. 5 Frozen surface PASS (`doctrine/` untouched). 6 Locked decision PASS. 7 Shared-file ownership
PASS (owned files only). 8 Production fragility N/A.

Dependents: WP02 depends on WP01; no rebase needed until WP01 is re-submitted.
