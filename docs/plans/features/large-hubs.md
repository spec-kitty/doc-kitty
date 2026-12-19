---
title: Large hubs
description: "A sidebar child cap and paged, filterable hub listings, so a section with hundreds of generated children stays usable and cheap to build."
doc_status: active
updated: 2026-12-19T00:00:00Z
type: Feature
kind: Feature
moscow:
  level: Should
  rationale: Mission, Op, pack and Gherkin sections can each hold hundreds of children. Today every child lands in every page's sidebar and on its hub.
tags: [sidebar, hubs, paging, scale, accessibility]
related:
  - architecture/research/missions-and-ops
  - plans/features/mission-status-portal
  - plans/features/packs
---

# Large hubs

When a hub has more children than a threshold, doc-kitty leaves them out of the
sidebar and lists them on the hub page instead. The listing is server-rendered and
paged, and with scripts it gains "load more", sorting and filters. Nothing about it
is specific to missions: packs, Gherkin features and any authored section with a
long tail benefit too.

Scope: Core.

Status: slices 1 and 2 shipped (#341 in 0.8.0; #342 and #429 in 0.8.1); slices
3 (#343) and 4 (#344) are open.

Design: [Missions and Ops as generated pages](../../architecture/research/missions-and-ops.md),
sections "The sidebar child cap" and "Listing a large hub".

## Goals

- A page's sidebar holds a bounded number of links, whatever the section size.
- Every child stays reachable without scripts, from the hub's paged listing.
- Agents and crawlers still reach every child through the sitemap and the agent
  API.
- A hub under the cap renders exactly as it does today.

## Non-goals

- Infinite scroll that loads on its own. Loading is always an explicit action.
- A second search index. Filters ride on the existing one.

## Slices

1. **Sidebar child cap** (#341). `sidebar.childCap` in site config (default 50), per
   section in `sections.yaml`, and per hub in frontmatter (`sidebar_child_cap`),
   resolved most specific first. Enforced in `shapeSidebar`. A capped group keeps
   its index link and one "N items" entry to the hub, marked current on a capped
   child. Prev/next follow the hub order. A `sidebar.hidden` hint for generated
   producers. *Done when*, on an example hub with 200 fixture children, the
   sidebar links per page in the built HTML are at most the cap plus two; a capped
   child shows the "N items" entry as current; and the output for an uncapped
   hub is byte-identical to today's.
2. **Paged hub listing** (#342). A hub over its cap whose children outnumber its
   page size (`hub_page_size`, a section's `hub.pageSize`, the site's
   `hub.pageSize`, default 50) lists its first page on the hub, then
   `/<hub>/page/N/` pages in the Starlight frame with a labelled pagination `nav`.
   Paged URLs are self-canonical and appear in every surface: the sitemap, the
   agent API, llms.txt and search, each once, with every child still listed once.
   The operator ruled this against the first plan, which kept paged URLs out of
   the sitemap: "The hub and sidenav exclusions are for human navigation ease
   purposes, not as a means to hide content." *Done when* every fixture child is
   reachable from the paged listing with scripts off, the pagination passes axe,
   and the sitemap holds every child and every paged URL once.
3. **Progressive listing** (#343). A build-time `index.json` per large hub (chunked), a
   "Load more" button with an `aria-live` count, sort and filter controls, and
   query-string state. A `hub_layout: cards` presentation over the same data (core
   #6941). *Done when* the controls pass axe and keyboard checks, a filtered URL
   reproduces its view on reload, and the index lists every child.
4. **Agent and feed modes** (#344). An `llms: summary` mode for `feeds`, so `llms.txt`
   lists a large hub and its `index.json` instead of every child. *Done when* the
   built `llms.txt` for the fixture hub has one entry plus the index, and the
   agent API still lists every child.

Each slice ships Vitest tests, an example fixture asserted on built output, a
configuration page, and a changelog fragment. Slice 1 also records its build-time
and HTML-size measurements on a 1,000-child fixture.

Order: 1, then 2, then 3 and 4 in either order. Slice 1 can ship alone.

## Slice 1 measurements

Measured on 2026-11-23 with `src/tests/fixtures/large-hub/measure.mjs`. The site
has one hub of 1,000 generated pages and 15 other pages, 1,015 pages in all. It
was built three times capped, with the default cap of 50, and three times
uncapped, with the cap set above the page count. The runs alternated between the
two, on Node 22 and one machine.

| Measure | Uncapped | Capped |
| --- | --- | --- |
| Median page HTML | 168,877 bytes | 24,013 bytes |
| All pages | 163.7 MiB | 23.5 MiB |
| Build time, three runs | 18.7 s, 20.0 s, 20.4 s | 13.9 s, 16.1 s, 15.1 s |
| Median build time | 20.0 s | 15.1 s |

The capped median page is 86% smaller, and the build takes about a quarter less
time. The page sizes are exact: they do not change from run to run. The build
times depend on the machine's load.
Uncapped, a page's size grows with the hub; capped, it does not.

## Slice 2 measurements

Measured on 2026-11-24 with `src/tests/fixtures/large-hub/measure.mjs --mode paged`.
The site has one hub of 1,000 generated pages, capped at the default cap of 50,
and 15 other pages. It was built three times paged, with the default page size
of 50, and three times unpaged, with `hub_page_size` above the page count. The
runs alternated between the two, on Node 22 and one machine.

| Measure | Unpaged | Paged |
| --- | --- | --- |
| Hub page HTML | 265,095 bytes | 39,171 bytes |
| Pages built | 1,015 | 1,034 |
| All pages | 23.5 MiB | 23.9 MiB |
| Build time, three runs | 16.7 s, 17.2 s, 16.6 s | 17.3 s, 18.0 s, 17.6 s |
| Median build time | 16.7 s | 17.6 s |

The paged hub page is 15% of the unpaged one (the target was at most 25%). The
nineteen listing pages add 0.4 MiB, and the build takes about 5% longer (the
target was at most 10%). The page sizes are exact; the build times depend on
the machine's load.

Tracked as epic #340.
