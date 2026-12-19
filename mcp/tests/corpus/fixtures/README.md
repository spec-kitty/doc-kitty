# Corpus test fixtures (WP02 scope: `mcp/tests/corpus/fixtures/`)

`example/` is a byte-faithful copy of a real build's machine artifacts:
mint with `pnpm --filter example build` (needs the PlantUML render server,
`docker run -d --rm -p 8091:8080 plantuml/plantuml-server:jetty`, plus
`DK_PLANTUML_SERVER_URL=http://localhost:8091/svg/ DK_DIAGRAM_BUILD_RENDER=on`),
then:

    cp -r example/dist/api mcp/tests/corpus/fixtures/example/api
    node mcp/tests/corpus/fixtures/derive.mjs

It bakes the deploy origin `https://spec-kitty.github.io/doc-kitty`; for a
LOCAL run that origin is effectively dead - exactly what the FR-007
re-origining tests exercise ("dead-origin" case, driven by `--link-base`).

The mutated directories are derivations, sliced to three pages (home +
context/audience + guides/getting-started) so tests stay small and fast:

- `unknown-major/` - index `version` major not in the supported set.
- `non-numeric-version/` - index `version` with no numeric major.
- `torn-build/` - one page artifact carries a diverging `buildId`.
- `pre-buildid/` - no `buildId` on any artifact and no `sections[]` (the
  pre-FR-008 / pre-WP01 migration-allowance corpus).
- `gated-pages/` - records carry no `_links.self` (site set `links.pages:false`).
- `malformed-title/` - first record's `title` removed (guard message check).
- `malformed-markdown/` - the `context/audience` page artifact loses its required `markdown`.

Provenance of the minted example copy: the lane-b `example/dist` build of
2026-11-01 (contract version "3", 70 agent-discoverable pages, `buildId`
present on index, pages and scenarios alike; scenario surface live).
Re-minted 2026-11-08 (openapi-second-slice WP03): 73 pages — the 3 synthetic
OpenAPI version records (`reference/api/{main,v1,v1-1}`, carrying the
OpenAPI-only `released`/`rawDocumentUrl`/`sha256` keys) are appended after
the docs records, and the page-artifact Atom files (`*.atom.xml`) now sit
beside the page JSON as they do in a real `dist/api`.
Re-minted 2026-11-24 (large-hubs paged hub listing, #342): 92 pages. It
picks up the pages added since (slice 1's `guides/capped-hub`, among others)
and the paged hub listing records (`guides/paged-hub/page/{2,3,4}`, carrying
`listing_of`/`page`/`of` and, on the page artifact, `children`), placed after
the docs records and before the OpenAPI records. Minted without the PlantUML
render server: the API artifacts carry the markdown source, not rendered SVG,
so it does not change them.
Updated 2026-11-25 (sub-processor catalog #403, WP06): the example site gained a
`_meta/subprocessors.yaml`, so its index links `subprocessors` and
`subprocessorFeed` (ADR-0086), and `api/subprocessors.json` is new. Only those
were carried over from a fresh build: the two `_links` entries, in the fresh
build's key order, and `api/subprocessors.json`, which reads no build clock and
carries no `buildId`. Everything else stays from the mint above, because a
full re-mint needs the PlantUML render server, and copying the fresh
`index.json` alone would tear its `buildId` from the pages'. `derive.mjs` was
re-run. When this was recovered onto main (2026-12-19), the same two `_links`
entries were re-applied on top of the 2026-11-24 re-mint, after `tomAnnex`, in
the order `indexLinks` writes them, and `derive.mjs` was run again.
WP05 owns `mcp/tests/fixtures/**` separately - keep this tree WP02-scoped and
re-mintable via the commands above.

Amended 2026-11-23 (#401, tom-annex-export WP03), **by hand, not re-minted**:
`example/api/index.json` gained `_links.tomAnnex`, with the exact value a fresh
`pnpm --filter example build` emits (the evidence index is linked because the
example has classified pages). Nothing else changed. A full re-mint needs the
PlantUML render server above, which was not available where WP03 ran; it also
picks up the pages added since the last re-mint (73 → 75 records), so do it
with the commands above wherever that server runs.

Re-minted 2026-12-12 (#459, the paged hub listing rebuilt on 0.8.0): 93
pages. It replaces the hand amendment above: `_links.tomAnnex` and the
evidence-index hub (`context/evidence-index`, #401) now come from a real build,
alongside the paged hub listing records. Minted without the PlantUML render
server, which does not change the API artifacts.
