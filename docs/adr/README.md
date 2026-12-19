---
okf_version: "0.2"
title: Decision Records
description: The immutable log of architectural decisions for the toolkit.
doc_status: active
updated: 2026-12-19T00:00:00Z
type: ADR
kind: Hub
---

# Decision Records

| ID | Title | Status | Date |
|----|-------|--------|------|
| [0001](./0001-build-on-astro-starlight.md) | ADR-0001: Build on Astro + Starlight | Accepted | 2026-08-21 |
| [0002](./0002-readme-as-index.md) | ADR-0002: README-as-index (with frontmatter) | Accepted | 2026-08-21 |
| [0003](./0003-root-docs-and-agent-extension.md) | ADR-0003: Render root docs/; add an agent extension | Accepted | 2026-08-21 |
| [0004](./0004-amend-common-docs-as-extensible-variation.md) | ADR-0004: Amend Common Docs as an extensible variation | Accepted | 2026-08-21 |
| [0005](./0005-frontmatter-doc-status-and-divio-type.md) | ADR-0005: Rename status to doc_status and add divio_type | Accepted | 2026-08-21 |
| [0006](./0006-direct-render-default-projection-deferred.md) | ADR-0006: Direct render by default; projection deferred | Accepted | 2026-08-21 |
| [0007](./0007-ci-cd-path-scoped-lanes.md) | ADR-0007: Path-scoped CI/CD lanes | Accepted | 2026-08-21 |
| [0008](./0008-swappable-theme-layer.md) | ADR-0008: Theme and chrome are a swappable, layered concern | Accepted | 2026-08-21 |
| [0009](./0009-finalize-metadata-contract.md) | ADR-0009: Finalize the metadata contract | Accepted | 2026-08-21 |
| [0010](./0010-planning-kinds-and-moscow.md) | ADR-0010: Planning page kinds and a MoSCoW field | Accepted | 2026-08-22 |
| [0011](./0011-theme-slot-surface-and-per-kind-layouts.md) | ADR-0011: Theme slot surface and per-kind layouts | Accepted | 2026-08-22 |
| [0012](./0012-slide-decks-static-reveal-from-markdown.md) | ADR-0012: Slide decks are static reveal.js built from Markdown | Accepted | 2026-08-24 |
| [0013](./0013-m1-chrome-substrate-single-layer.md) | ADR-0013: M1 chrome substrate — single-layer manifest and static token delivery | Accepted | 2026-08-23 |
| [0014](./0014-upgrade-starlight-for-route-data-api.md) | ADR-0014: Upgrade Starlight to 0.32 for the route-data API | Accepted | 2026-08-23 |
| [0015](./0015-m2-slot-resolution-and-components-map-seam.md) | ADR-0015: M2 slot resolution, the pass-through surface, and the components-map seam | Accepted | 2026-08-23 |
| [0016](./0016-accent-text-bridge-correction.md) | ADR-0016: Bridge --sl-color-text-accent from --dk-color-text-accent | Accepted | 2026-08-23 |
| [0017](./0017-m3-content-block-rendering-seam.md) | ADR-0017: M3 content-block rendering seam (carrier-body, token-styled) | Accepted | 2026-08-24 |
| [0018](./0018-citation-catalog-collections.md) | ADR-0018: Citation catalog collections (bibliography + tools) | Accepted | 2026-08-24 |
| [0019](./0019-persona-attribute-fields.md) | ADR-0019: Persona attribute fields (role, goals, responsibilities) | Accepted | 2026-08-24 |
| [0020](./0020-persona-location-reconciliation.md) | ADR-0020: Persona location reconciliation (context/audience/) | Accepted | 2026-08-24 |
| [0021](./0021-deck-routing-seam-out-of-frame-override.md) | ADR-0021: Decks render out-of-frame by a path-scoped Astro route override | Accepted | 2026-08-24 |
| [0022](./0022-reveal-integration-and-token-theme.md) | ADR-0022: reveal.js integration — pinned 6.0.1, core+Notes, browser-only init, --dk-* token theme | Accepted | 2026-08-24 |
| [0023](./0023-diagram-render-and-metadata-seam.md) | ADR-0023: Client-side diagram rendering, one render owner, and the %%-metadata → accessible-figure seam | Accepted | 2026-08-25 |
| [0024](./0024-diagram-token-promotion-and-brand-wiring.md) | ADR-0024: Promote --dk-diagram-* to the Default catalog and the brand layer, retire the orphan | Accepted | 2026-08-25 |
| [0025](./0025-glossary-on-this-page-block-and-remark-render-channel.md) | ADR-0025: The "On this page" block and the remark→render data channel (ADR-0017 companion) | Accepted | 2026-08-30 |
| [0026](./0026-glossary-source-and-generation-seam.md) | ADR-0026: Glossary source, validation, and the codegen-into-collection generation seam | Accepted | 2026-08-26 |
| [0027](./0027-auto-link-resolution-scoping-and-term-directive.md) | ADR-0027: Auto-link resolution, per-page scoping, and the :term directive | Accepted | 2026-08-26 |
| [0028](./0028-glossary-frontmatter-fields.md) | ADR-0028: The glossary_context and glossary_autolink frontmatter fields | Accepted | 2026-08-26 |
| [0029](./0029-sidebar-autogenerate-content-root-coupling.md) | ADR-0029: The registry sidebar prefixes autogenerate directories with docsDir | Accepted | 2026-08-28 |
| [0030](./0030-markua-preprocess-to-directive.md) | ADR-0030: Render Markua by preprocessing to remark-directive | Accepted | 2026-08-30 |
| [0031](./0031-vocabulary-override.md) | ADR-0031: Consumer-overridable type/kind vocabulary | Accepted | 2026-08-31 |
| [0032](./0032-adr-index-generation.md) | ADR-0032: Generate the ADR index; two-tree mechanism with a lockfile sync-check | Accepted | 2026-11-01 |
| [0033](./0033-flexible-section-identity.md) | ADR-0033: Flexible section identity — configurable index basename and first-class section rename | Accepted | 2026-09-03 |
| [0034](./0034-redirect-coverage-gate.md) | ADR-0034: Redirect-coverage primitive — committed baseline, native redirects, target-aware bare-Node gate | Accepted | 2026-09-03 |
| [0035](./0035-vocabulary-core-consolidation.md) | ADR-0035: Single-sourced vocabulary/type-derivation core (two-layer pure-ESM) | Accepted | 2026-09-04 |
| [0036](./0036-diagram-figure-ownership.md) | ADR-0036: Diagram-figure ownership — one node type per pipeline stage | Accepted | 2026-09-04 |
| [0037](./0037-base-aware-link-fail-closed-gate.md) | ADR-0037: Base-aware internal links and a fail-closed, built-output link gate | Accepted | 2026-09-04 |
| [0038](./0038-decks-markua-capable.md) | ADR-0038: Decks are Markua-capable | Accepted | 2026-09-06 |
| [0039](./0039-glossary-link-node-aria-label.md) | ADR-0039: One shared glossary link-node builder + aria-label term affordance | Accepted | 2026-09-06 |
| [0040](./0040-build-time-diagram-render-dual-mode.md) | ADR-0040: Build-time diagram render (Mermaid + PlantUML), dual-mode | Accepted | 2026-12-13 |
| [0041](./0041-markua-footnotes.md) | ADR-0041: Markua footnotes via remark-gfm identifier normalisation | Accepted | 2026-09-08 |
| [0042](./0042-native-documentation-charter.md) | ADR-0042: A native documentation charter — borrow the shape, not the engine | Accepted | 2026-09-14 |
| [0043](./0043-toolkit-package-scope-and-self-reference.md) | ADR-0043: DocKitty ships under the @spec-kitty scope; NFR-001 forbids runtime coupling, not self-reference | Accepted | 2026-09-28 |
| [0044](./0044-header-carrier.md) | ADR-0044: Header is the fifth carrier; a theme replaces the site header through dk:site-header | Accepted | 2026-10-13 |
| [0045](./0045-frame-width-token.md) | ADR-0045: The page frame is full width by default; --dk-width-frame caps it | Accepted | 2026-10-13 |
| [0046](./0046-gherkin-feature-pages.md) | ADR-0046: Render Gherkin .feature files as Specification pages by codegen into the docs collection | Accepted | 2026-11-13 |
| [0047](./0047-relative-markdown-links.md) | ADR-0047: Relative Markdown links are rewritten at build | Accepted | 2026-10-13 |
| [0048](./0048-generated-page-names-and-empty-sources.md) | ADR-0048: Generated index page names and empty Gherkin sources | Accepted | 2026-10-13 |
| [0049](./0049-openapi-reference-via-existing-integration.md) | ADR-0049: OpenAPI reference pages through an existing integration | Accepted | 2026-10-29 |
| [0050](./0050-route-collisions-and-single-index-setting.md) | ADR-0050: Route collisions are fatal, and index names are set once | Accepted | 2026-10-14 |
| [0051](./0051-gherkin-in-any-page.md) | ADR-0051: Render Gherkin in any page, from a fence or an include | Accepted | 2026-10-14 |
| [0052](./0052-runtime-slot-name-validation.md) | ADR-0052: Theme slot names are checked when the config loads | Accepted | 2026-10-14 |
| [0053](./0053-reading-width.md) | ADR-0053: The reading column defaults to 60rem for all body content | Accepted | 2026-10-14 |
| [0054](./0054-gherkin-draft-hubs-titles-and-scenario-route.md) | ADR-0054: Draft hubs, hub titles, a near-miss status warning and a scenario route for Gherkin pages | Accepted | 2026-10-14 |
| [0055](./0055-gherkin-scenario-results.md) | ADR-0055: Show each scenario's result from the site's Cucumber report | Accepted | 2026-10-14 |
| [0056](./0056-gherkin-results-followups.md) | ADR-0056: Gherkin results in CI, and a translatable Overview label | Accepted | 2026-10-14 |
| [0057](./0057-internal-env-handoff-seam.md) | ADR-0057: One owner for DocKitty's internal environment handoffs | Accepted | 2026-11-03 |
| [0058](./0058-build-state-owner-and-config-split.md) | ADR-0058: One owner for build state, a split config, and the env reader | Accepted | 2026-10-17 |
| [0059](./0059-content-graph-and-okf-alignment.md) | ADR-0059: A published content graph, and alignment with OKF v0.2 | Accepted | 2026-11-22 |
| [0060](./0060-markdown-processor-unified-for-astro-7.md) | ADR-0060: Keep remark and rehype on Astro's unified() processor for Astro 7 | Accepted | 2026-10-18 |
| [0061](./0061-gherkin-authoring-aids.md) | ADR-0061: Gherkin authoring aids: a folder default glossary context and an imperative-step lint | Accepted | 2026-10-19 |
| [0062](./0062-specification-layout-and-draft-notice.md) | ADR-0062: A Specification layout with a header card, and a draft notice on every draft page | Accepted | 2026-10-19 |
| [0063](./0063-sidebar-carrier.md) | ADR-0063: Sidebar is the sixth carrier; the sidebar reveal runs right after the sidebar markup | Accepted | 2026-10-19 |
| [0064](./0064-default-frame-cap.md) | ADR-0064: The page frame is capped at 120rem by default | Accepted | 2026-10-19 |
| [0065](./0065-kind-required-again.md) | ADR-0065: `kind` is required on every page again | Accepted | 2026-10-25 |
| [0066](./0066-sidebar-tint-bleeds-past-the-frame.md) | ADR-0066: The sidebar tint bleeds out to the viewport edge | Accepted | 2026-10-25 |
| [0067](./0067-schematic-pages-reference-a-schema.md) | ADR-0067: Schematic pages reference a schema file | Accepted | 2026-10-30 |
| [0068](./0068-github-alerts-as-starlight-asides.md) | ADR-0068: Render GitHub alert blockquotes as Starlight asides | Accepted | 2026-11-01 |
| [0069](./0069-configurable-adr-id-and-frontmatter-status.md) | ADR-0069: A configurable ADR id, and a frontmatter status fallback | Accepted | 2026-11-01 |
| [0070](./0070-excluded-folders.md) | ADR-0070: A site can leave whole docs folders out of the build | Accepted | 2026-10-31 |
| [0071](./0071-legacy-html-redirects-as-flat-stubs.md) | ADR-0071: Legacy .html URLs redirect through flat stub files | Accepted | 2026-11-01 |
| [0072](./0072-parallel-landing-without-shared-files.md) | ADR-0072: Land PRs in parallel without shared hand-edited files | Accepted | 2026-11-01 |
| [0073](./0073-generic-mcp-server-over-published-artifacts.md) | ADR-0073: One generic MCP server over published artifacts | Accepted | 2026-11-21 |
| [0074](./0074-plantuml-external-include-opt-in.md) | ADR-0074: Let operators opt PlantUML into external includes | Accepted | 2026-11-03 |
| [0075](./0075-sidebar-carrier-renders-own-sublist-on-opt-in.md) | ADR-0075: The Sidebar carrier renders its own sublist on opt-in | Accepted | 2026-11-06 |
| [0076](./0076-carrier-places-hub-blocks-after-layout.md) | ADR-0076: Place a hub's metadata blocks after its layout | Accepted | 2026-11-05 |
| [0077](./0077-shared-disclosure-control.md) | ADR-0077: One disclosure control over a native details baseline | Accepted | 2026-11-06 |
| [0078](./0078-openapi-surface-matrix.md) | ADR-0078: The OpenAPI surface matrix | Accepted | 2026-11-08 |
| [0079](./0079-kitty-packs-through-a-charter-contract-reader.md) | ADR-0079: Kitty packs as generated pages, read through a charter-contract reader | Accepted | 2026-11-13 |
| [0080](./0080-tom-classification-field-and-measures-catalog.md) | ADR-0080: A tom_classification field and a measures catalog | Accepted | 2026-11-22 |
| [0081](./0081-print-and-pdf-output-from-built-html-via-chromium.md) | ADR-0081: Print and PDF output from built HTML via Chromium | Proposed | 2026-11-25 |
| [0082](./0082-missions-and-ops-through-a-mission-status-contract-reader.md) | ADR-0082: Missions and Ops as generated pages, read through a mission-status contract reader | Accepted | 2026-11-23 |
| [0083](./0083-producer-registry-and-ownership-scopes.md) | ADR-0083: A producer registry with an ownership scope per producer | Accepted | 2026-11-23 |
| [0084](./0084-sidebar-child-cap.md) | ADR-0084: A sidebar child cap, set per hub, section or site | Proposed | 2026-11-23 |
| [0085](./0085-role-kind.md) | ADR-0085: A Role kind for accountable functions | Accepted | 2026-11-24 |
| [0087](./0087-generated-section-contract.md) | ADR-0087: A generated-section contract: one stamp, one drift gate, registry ownership | Accepted | 2026-11-24 |
| [0088](./0088-required-fields-when-status.md) | ADR-0088: Require a field when a page has a given status | Accepted | 2026-12-12 |
| [0089](./0089-paged-hub-listing.md) | ADR-0089: Paged hub listings, included in every surface but the feeds | Proposed | 2026-11-25 |
| [0090](./0090-plantuml-render-in-the-toolkit.md) | ADR-0090: The toolkit renders PlantUML itself, without astro-plantuml | Proposed | 2026-12-13 |
| [0091](./0091-group-index-in-a-consumer-written-sidebar.md) | ADR-0091: A consumer-written sidebar can mark a group's index | Proposed | 2026-12-16 |
| [0092](./0092-ship-native-skills-in-the-toolkit.md) | ADR-0092: Ship the native skills in the toolkit package | Proposed | 2026-12-19 |

New ADRs copy
[`template.md`](https://github.com/open-kitty/doc-kitty/blob/main/docs/adr/template.md)
and take the next free number. Do not edit the table above: after a merge, the
ADR index workflow regenerates it and proposes it as one bot PR, and CI fails two
ADRs that share a number
([ADR-0072](./0072-parallel-landing-without-shared-files.md)).
