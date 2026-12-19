---
affected_files: []
cycle_number: 1
mission_slug: native-skills-delivery-01MA6E1P
reproduction_command:
reviewed_at: '2026-12-19T10:29:05Z'
reviewer_agent: reviewer-renata
wp_id: WP02
---

# WP02 review feedback (cycle 1) — reviewer-renata

**Decision: changes requested.**

What holds: one `checkSkill` runs on the shipped skills and on every seed (seeds are applied in memory to the shipped skill as well as the base fixture), each seed must yield exactly its own check id, the negative control is clean, no `doctrine/` import, 35/35 pass in ~0.5 s (NFR-003). Scratch probes on real skills (reverted, nothing committed) confirmed `/api/nope.json`, `dockitty-lint`, "twelve sections", bare `adr/README.md`, bare `index.md` are caught.

## Findings

1. [HIGH] src/tests/native-skills.test.ts:checkVocabulary — T008/FR-007 asks to check values wherever a skill enumerates sections, statuses or required fields ("backticked lists near those words"). The check only recognises fixed shapes (`doc_status: x`, `` `doc_status` (…) ``, `--sections a,b`, `Required:`). Probes all MISSED on the real write skill: "Valid statuses are `draft`, `active` and `retired`."; "Required fields are `title`, `summary` and `updated`."; "Sections: `context`, `howtos`, `adr`."; "Set `doc_status` to `retired` once replaced." The seeds are shaped to the parser, so the positive controls pass while the criterion stays narrow (no-op-passable for the prose forms SC-002 measures). Recommendation: detect backticked lists in a sentence that names sections / statuses / status values / required fields (and `doc_status` … `<value>`), check each listed value; add seeds in those prose shapes.
2. [MEDIUM] checkRoutes — the lookbehind `(?<![\w/.-])` skips `/api/…` inside a full URL: "https://example.org/api/nope.json" MISSED. Recommendation: also match paths after a host; seed it.
3. [LOW] checkVocabulary count regex — "12 default doc sections" MISSED (only canonical/default/standard qualifiers allowed). Allow up to ~2 intervening words; seed it.
4. [LOW] FORBIDDEN forbidden-spec-kitty — "`spec-kitty`" (closing backtick) MISSED. Allow a following backtick/punctuation while keeping the `@spec-kitty/` exclusion.
5. [LOW] checkDelivery link-ref — `raw.githubusercontent.com/open-kitty/doc-kitty/<ref>/` links are not pinned-checked. Optional.
6. [INFO] surfaceRoutes() parses source text. It fails closed (a missed route flags the skill; empty parse fails the sources test), so acceptable; exporting `SURFACE_ROUTES` from served-surfaces.ts is cleaner but outside WP02's owned files — raise as a follow-up, not a blocker.
7. [INFO] link-ref/provenance-version fail on every version bump (reported "stale"). Correct for P-3 tag pinning; relies on WP05 documenting the update in the release steps.
