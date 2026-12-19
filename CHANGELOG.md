# Changelog

All notable changes to `@open-kitty/doc-toolkit` (published as
`@spec-kitty/doc-toolkit` up to 0.8.1) are recorded here. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

<!-- Unreleased entries live in docs/changelog/unreleased/ as one file per change and are written here at release time. Do not add entries here. -->

## [0.8.4] — 2026-12-19

### Added

- **The toolkit package ships three agent skills (#504).** Before, the DocKitty skills lived in the repository's `agents/` folder, did not ship with `@open-kitty/doc-toolkit`, and were due to be retired once open-packs shipped the convention doctrine. Now `doc-kitty-find`, `doc-kitty-write` and `doc-kitty-scaffold` ship in the package's `skills/` folder. They are based on Common Docs, add the Kitty twists and the toolkit's `dockitty-*` commands, and need no Spec Kitty. They stay when open-packs ships the doctrine: the skills carry how to operate the toolkit, the doctrine states the convention. Their links to the convention and the ADRs are pinned to the release tag (`blob/v<version>/`), and a drift gate keeps them in step with the package version. See [ADR-0092](docs/adr/0092-ship-native-skills-in-the-toolkit.md).
- **`dockitty-skills` installs the skills for a coding assistant (#504).** Before, a consumer copied the skills by hand from the repository. Now `pnpm exec dockitty-skills install --harness claude` (or `--harness agents`, or `--target <dir>`) places them, `check` reports whether each copy is current, stale, drifted, missing or foreign, and any copy of a skill the package no longer ships as orphaned, and `remove` takes them out. It is opt-in and never runs on package install. It writes or removes only directories it installed, and keeps a copy you edited unless you pass `--force-owned`. See [the consumer setup guide](docs/guides/consumer-setup.md).

### Removed

- **The `doc-kitty-convert` skill is retired (#504).** Before, a convert skill guided migrating an existing docs tree. Now there is no convert skill: follow [Adopting the toolkit](docs/guides/adopting.md) to migrate a tree.

### Fixed

- **The Kitty Variation doctrine validates against Charter's packs contract, and ships as files for open-packs' `writing` pack (#503).** Before, `doctrine/kitty-variation/` staged a pack of its own (1.0.0, shipped in 0.8.0), and Charter's contract refused its styleguide. The styleguide carried `applies_to_languages` and an inline `anti_patterns` list: `contract-packs-v0.1.0-rc.2` refused three anti-patterns that had no examples, and `rc.3` has neither field. Now the directory holds only the files open-packs copies into `writing`, whose version governs their release. The pack's `pack.yaml`, manifest and README are gone. Each anti-pattern is its own file, `anti_patterns/<id>.anti-pattern.yaml`, with a severity and examples. The styleguide drops both fields. The guidance is the same. Before a release that changes these files, a maintainer checks them with Charter's tools. See [`doctrine/README.md`](doctrine/README.md#qualifying-against-the-charter-contract).
- **A Kitty structural-lint policy (#503).** Before, `writing`'s structural lint failed a conforming Kitty tree under its default policy: it did not sanction `presentations/` and did not exempt `log.md`. Now `doctrine/kitty-variation/assets/kitty_variation_structural_lint.config.yaml` holds a policy derived from the Kitty vocabulary. Pass it to the lint with `--styleguide`. See [`doctrine/README.md`](doctrine/README.md#the-structural-lint).
- **The packs reader uses the charter's `contract-packs-v0.1.0-rc.3` (#503).** Before, doc-kitty vendored `rc.2`. Now it classifies pack files by rc.3's letter-case rules, and passes all of rc.3's conformance cases. A file whose lower-case spelling belongs to a retired layout, such as `Mission-Steps/plan/specify.md`, is now reported `retired`, not `unmodelled`. A file whose lower-case spelling a `files` rule takes now gets that kind. Anti-pattern files are read. A site that pins its own contract with `packs.contract` is unaffected. See [the packs architecture](docs/architecture/packs.md).

- **The link gate no longer reports a link to a sibling site on the same
  GitHub Pages origin.** Before, with `--site`, every same-origin absolute URL
  in `rss.xml`, `llms.txt` or the agent API that lacked the site's base failed
  as a base-less self-link. On an organisation's Pages origin
  (`https://<org>.github.io/<repo>/`) that includes a page citing another
  project's site, such as a release index. Now such a URL is reported only
  when, read as a route of this site, it names a page or file the build
  emits, which is the base-less self-link the check exists to catch.

- **The example docsite names its real address.** Before, the example site
  baked the former `spec-kitty.github.io` origin into its canonical links,
  sitemap, feeds, `llms.txt` and machine API, and the Markua showcase loaded an
  image from it. That domain has served nothing since the repositories moved to
  the `open-kitty` organisation. Now the site, the link gate and the build
  assertions use the `open-kitty.github.io` origin, and the edit, raw and
  install links point at the `open-kitty/doc-kitty` repository.

## [0.8.3] — 2026-12-16

### Added

- **A sidebar you write yourself can make a group's label the link to its index page (#463).** Before, only a generated sidebar could do this, with `sidebar: { titleIsIndex: true }`, so a hand-written sidebar had to list each group's overview as a separate entry. Now, mark the first item of a group with `attrs: { 'data-dk-group-index': '' }`: the group's label opens that page, the page is not listed again, and a chevron opens and closes the group. A sidebar with no mark renders exactly as before, and a mark anywhere else stops the build with a `[dk-config]` message. See [Consumer setup](docs/guides/consumer-setup.md#a-group-index-in-a-sidebar-you-write) and [ADR-0091](docs/adr/0091-group-index-in-a-consumer-written-sidebar.md).

## [0.8.2] — 2026-12-16

### Changed

- **The package is now `@open-kitty/doc-toolkit`.** The repository moved from the
  `spec-kitty` GitHub organisation to `open-kitty`, and GitHub Packages ties an
  npm scope to the organisation that owns it, so the toolkit is published under
  the new scope from this release on. The code is the same as 0.8.1. To upgrade,
  point the `@open-kitty` scope at `https://npm.pkg.github.com` in your `.npmrc`,
  replace `@spec-kitty/doc-toolkit` with `@open-kitty/doc-toolkit` in
  `package.json` and in every import and asset path (for example
  `@open-kitty/doc-toolkit/config`), and reinstall. Releases up to 0.8.1 stay
  under the old name.
- **Open Kitty Community is the copyright holder.** Before, `LICENSE` and
  `NOTICE` (in the repository and in the published `src/` package) named
  Spec Kitty, Inc. Now they name Open Kitty Community, because Spec Kitty, Inc.
  is shutting down and the Open Kitty community takes the project over. The
  licence stays MIT, the Common Docs and third-party notices are unchanged, and
  contributors keep the copyright in their own contributions.

## [0.8.1] — 2026-12-13

### Added

- **Large hubs list their pages across static listing pages (#342, #429).**
  Before, a hub over its sidebar child cap still listed every page as a card on
  one page. Now such a hub lists its first page of cards and links
  `/<hub>/page/2/` onwards with a labelled pagination that needs no script. Set
  the page size (default 50) with `hub_page_size` on the hub, `hub.pageSize` on a
  section, or `hub.pageSize` in `defineDocKittyIntegrations`. Listing pages are
  in the sitemap, search, the agent API (`kind: "Listing"` records with their
  children) and `llms.txt`, each once; the RSS and Atom feeds leave them out. On
  a translated site each locale pages to its own depth, and a listing page's
  `hreflang` links and language picker name only the listing pages that are
  built. Paging is on by default: after upgrading, a hub with more pages than
  its cap and its page size (both 50 by default) is paged; raise either to keep
  it on one page. A hub that is not paged, and a site with
  no paged hub, builds exactly as before. The route-shaping hub data now covers
  every hub, also on sites with their own sidebar; `HubCap` gained the optional
  `capped` and `pageSize` fields, and `cappedHubCaps` filters the capped ones. A
  strict Content Security Policy must allow the pagination's inline-style hash.
  See [Page large hub listings](docs/guides/paged-hub-listing.md) and
  [ADR-0089](docs/adr/0089-paged-hub-listing.md).

### Security

- **The toolkit no longer installs `astro-plantuml`, `glob` 10, `minimatch` 9 or
  `axios`.** Before, the toolkit depended on `astro-plantuml`, which brought in
  `glob` 10.5.0 and `minimatch` 9.0.9 with four open advisories
  (`GHSA-3g3m-2fjr-6pw4`, `GHSA-c6wh-w8c3-cv3g`, `GHSA-c859-jr93-m5j4`,
  `GHSA-g3hv-75wg-m249`) and no release that fixes them. Now, the toolkit requests
  each PlantUML diagram from the server itself. The rendered pages are the same.
  A failed render now names the server's reason, and a redirect from the server
  fails the render: set `DK_PLANTUML_SERVER_URL` to the final address. A build that reaches its
  PlantUML server through `HTTP_PROXY`/`HTTPS_PROXY` must set
  `NODE_USE_ENV_PROXY=1`. See
  [ADR-0090](docs/adr/0090-plantuml-render-in-the-toolkit.md).

## [0.8.0] — 2026-12-12

### Added

- **A pack reader, pinned to the charter's packs contract (#330).** Before,
  doc-kitty could not read a Spec Kitty pack. Now `readPack(dir)` reads a pack
  directory into one model: identity, the README's title, preamble and
  sections, presets, mutability levels, an inventory per kind, a manifest whose hashes are
  recomputed, and warnings that never fail the build. It classifies files with a
  vendored snapshot of the charter's packs contract at
  `contract-packs-v0.1.0-rc.1`, checked by a lock and by the charter's own
  conformance cases. `pnpm packs:sync-contract --ref <tag>` refreshes the
  snapshot. The new `packs.charterLock` and `packs.contract` options pin the
  contract, and `dockitty-read-pack <dir> --json` prints the model. Pack pages
  follow in #338. See
  [ADR-0079](docs/adr/0079-kitty-packs-through-a-charter-contract-reader.md).
- **One registry for generated pages (#330).** Before, the frontmatter gate,
  the stamp helpers and the Gherkin generator each named the Gherkin and
  glossary producers themselves. Now every producer is registered once, with an
  ownership scope: a whole section, or directories inside one. A stamp outside
  its producer's scope no longer exempts a page. See
  [ADR-0083](docs/adr/0083-producer-registry-and-ownership-scopes.md).

- **A sidebar child cap keeps large hubs out of every page's sidebar (#341).**
  Before, every page of a folder was listed in every page's sidebar, so a hub
  with hundreds of pages put hundreds of links on each page. Now, a hub (a folder whose
  index page has `kind: Hub`) with more pages than its cap (default 50) shows its overview link and one "N pages"
  entry, marked current on every page below the hub, and prev/next follow the
  hub's order. The cap is on by default, so an existing hub with more than 50
  pages is capped when you upgrade; set a higher cap to keep it expanded. Set the cap with `sidebar.childCap` in the site config, on a section in
  `sections.yaml`, or with `sidebar_child_cap` on a hub; label the entry with
  `sidebar.cappedLabel` or the `dockitty.sidebar.cappedEntry` UI string. Page
  generators can use `cappedChildHidden` from `@spec-kitty/doc-toolkit/child-cap`.
  See [Cap large sidebar groups](docs/guides/sidebar-child-cap.md) and
  [ADR-0084](docs/adr/0084-sidebar-child-cap.md).

- **Pages print cleanly, and dark mode prints light, with `print: true` (#378).**
  Before, a reader in dark mode printed a near-black page, with the header bar,
  lightbox buttons and machine-readable links on it. Now an opt-in print layer
  hides the screen chrome, keeps the page title, status and metadata band,
  prints on white, fits diagrams to the sheet, wraps code, and prints the
  address of external links. A `beforeprint` hook switches to light mode for the
  print, and a print-only fallback generated from the theme covers browsers that
  print without the event. `printControl` and any PDF turn the layer on too, and
  the starter configuration for new sites sets `print: true`. A site that sets
  none of these builds exactly what it built before. A theme overrides any rule,
  including the A4 paper size. See
  [Printing and PDF](docs/guides/printing-and-pdf.md).

- **An optional print control on every page (#379).** Before, readers had only
  the browser's own print command. Now `printControl: true` adds a "Print /
  Save as PDF" button to each page. When the page's section has its own PDF, a
  "Download section PDF" link follows it. The control is off by default and is
  hidden on paper.

- **Sections and the whole site can be published as PDFs (#380, #381, #382).**
  Before, a site had no way to offer a section, or the whole site, as one
  document. Now `pdf: true` on a section in `sections.yaml`, or
  `defineDocKittyIntegrations({ pdf: { sections, site, exclude } })`, adds a
  print document at `/print/<section>/` or `/print/`, rendered through the
  site's own pipeline behind a cover page. `dockitty-pdf` prints these to
  `dist/pdf/<name>.pdf` with the Playwright Chromium the toolkit already uses.
  The PDFs are tagged and outlined, and two prints give the same bytes.
  `dockitty-assert-pdf` and `dockitty-assert-pdf-determinism` check them. Slide
  decks, OpenAPI pages and template pages are never included. See
  [ADR-0081](docs/adr/0081-print-and-pdf-output-from-built-html-via-chromium.md).

- **A site with classified pages can build an evidence index of its measures
  (#401).** Before, the measures that pages classify with `tom_classification`
  were only visible page by page. Now a site that sets `tomAnnex: true` (off by
  default) builds `api/tom-annex.json`:
  per measure of the catalog, the published pages that evidence it, by scope,
  and the measures nothing evidences yet. It is labelled "Evidence index, not
  the contractual annex.", carries a not-legal-advice notice, the open questions
  for counsel and an ADR-0087 `generated` stamp, and is linked from
  `api/index.json` and copied into the OKF export. Drafts never count, and a
  site that leaves the option off, or has no published classified page, builds
  nothing new. The new `dockitty-tom-annex`
  command writes an opt-in committed snapshot and hub page and checks them for
  drift, including a stamp `by` whose version is not a SemVer 2.0.0 version. See [the guide](docs/guides/tom-annex.md).

- **Operating-model templates and a Role kind (#402).** Before, the stub tools
  wrote pages with frontmatter and a TODO body only, and an accountable function
  had no page kind. Now `new-doc --template <id>` writes one of twelve
  operating-model templates, and `scaffold --preset operating-model` writes the
  set with an `operating-model/` section index. Each template holds headings and
  authoring prompts only, and presets its `tom_classification` measures at
  organisation scope. Neither tool overwrites an existing file. A new `Role`
  kind records an accountable function and requires `role` and
  `responsibilities`. The `operating-model` section is opt-in, through a
  documented `sections.yaml` entry. Two runs without a template also change:
  `new-doc` refuses a `--title` with a control character, a slug with a `..`
  segment, a bare `--title` and extra positional arguments (exit 2), and
  `scaffold` no longer takes a flag's value, such as `--index-basename index`,
  as its base folder. See
  [ADR-0085](docs/adr/0085-role-kind.md) and
  [Documenting your operating model](docs/guides/operating-model.md).

- **Pages can classify the technical and organisational measures they evidence
  (#406).** Before, a page could not say which data-protection measure it
  documents. Now an optional `tom_classification` field lists measure ids, each
  with an optional `scope` (`system` or `organisation`) and `note`. Ids resolve
  against `docs/_meta/measures.yaml`, or against a shipped default of the 17
  example headings of the EU standard contractual clauses (Decision (EU)
  2021/914, Annex II), the first four also citing GDPR Art. 32(1)(a)–(d). An
  unknown id fails the build and `pnpm validate:catalog`. The content graph gains `classified-as`
  edges, `/api/pages` records list the resolved measures, and the OKF export adds
  a Measures section. See
  [ADR-0080](docs/adr/0080-tom-classification-field-and-measures-catalog.md).

- **The ADR index generator ships as the `dockitty-adr-index` bin (#464).**
  Before, a consumer called `scripts/generate-adr-index.mjs` by its path inside
  `node_modules`, which is internal layout, not a published interface. Now
  `dockitty-adr-index` rewrites the index, `--check` exits 1 when it is stale,
  and `--check-ids` exits 1 when two ADRs share an id, naming both files. The
  id rule comes from the charter's `adr.id`, so date-named ADRs in era folders
  are checked too (#356). It takes `--dir`, `--readme`, `--docs-root` and
  `--docs`, and a usage error exits 2 with the usage text, as the other gates
  do. That covers an unknown option, a missing value, `--check` with
  `--check-ids`, a folder or README that does not exist, a README with no
  table, and a malformed `adr.id`. The script path keeps working. See
  [Consumer setup](docs/guides/consumer-setup.md).

- **A charter can require a field when a page has a given status (#465).**
  Before, `required_fields` held one required set for all pages, so a rule such
  as "an `active` page must carry `verified`" was left to review. Now,
  `required_fields.when_status` maps a status to the fields its pages must carry
  (`when_status: { active: [verified] }`). Both `dockitty-validate-frontmatter`
  and the build reject a page that lacks one, naming the page, the field and
  the status. The check is for presence only. Generated pages are exempt. An
  unknown status, a malformed list or an undeclared field fails at charter
  load. Without the key, nothing changes. See
  [ADR-0088](docs/adr/0088-required-fields-when-status.md) and the
  [consumer setup guide](docs/guides/consumer-setup.md).
  The Kitty Variation doctrine pack (1.0.0, unreleased) and the
  `doc-kitty-write` skill now tell agents to leave such a page `draft` rather
  than fabricate the field.

- **The Kitty Variation is staged as pack-ready doctrine (#467).** Before, no
  governance artifact stated the convention, and the `agents/` skills were its
  only guidance for agents. Now `doctrine/kitty-variation/` holds a styleguide,
  four procedures recast from those skills, a glossary context, `pack.yaml` and
  a verified `pack-manifest.yaml`. spec-kitty-open-packs can package it as is.
  `pnpm generate:doctrine` writes it from the vocabulary the validator enforces,
  and `pnpm validate:doctrine` checks it. A test fails when it drifts from that
  vocabulary, from `docs/context/convention.md` or from its version, or when
  `dockitty-read-pack` reports a warning. The hand-off is in
  [`doctrine/README.md`](doctrine/README.md).

### Changed

- **CI prints the example's PDFs, and the deploy publishes them (#396, #397).**
  Before, nothing built or checked a PDF. Now an advisory `pdf` lane prints the
  example's PDFs from the drafts-off build, then checks them and proves two
  prints are identical. The deploy on `main` publishes them at `/pdf/`. The lane
  is not part of `ci-ok` yet. See [Activating and operating CI/CD](docs/ops/ci-cd.md).

- **`dockitty-export-okf` carries the evidence index, and its conformance check
  resolves links to non-Markdown files (#401).** Before, the export ignored a
  `tom-annex.json` beside the content graph, and the on-disk conformance check
  registered only Markdown files, so a bundle page that linked to another file
  in the bundle read as a broken link. Now the export copies `tom-annex.json`
  into the bundle with a root-index entry, and stops with an error if that file
  is not a `doc-kitty/tom-annex` index. The check registers every file in the
  bundle, so a link to a file that is there resolves. A site that opts in with
  `tomAnnex: true` also gains `tomAnnex` in its `api/index.json` links, which
  changes a pinned link set.

- **A generated page keeps its `by` only when the version in it is a SemVer
  2.0.0 version (#401).** Before, the stamp carry-over accepted any `x.y.z`
  with a loose suffix, so a hand-edited `by` such as `doc-kitty-gherkin/01.00.00`
  or `doc-kitty-glossary/1.0.0+.` was kept while the content was unchanged. Now
  the version must follow the SemVer 2.0.0 grammar, with no leading zeros and
  no empty identifier, and stay within npm semver's bounds (at most 256
  characters, each number a safe integer). Any other `by` is rewritten with
  the current toolkit version. This covers the Gherkin and glossary pages and
  the evidence index. A committed `by` that names a released version is
  unaffected.

- **A pack manifest's own hash is checked (#417).** Before, the pack reader
  showed `manifest_hash` as written and never recomputed it. Now it recomputes
  the hash from the manifest's RFC 8785 canonical JSON, as the charter's schema
  defines it. A manifest whose hash does not match reads as unverified, with a
  `manifest-own-hash-mismatch` warning, even when every constituent matches.
  A manifest with no `manifest_hash`, which verified before, now reads as
  unverified too, with a `manifest-own-hash-missing` warning.
  `packManifestHash` is exported. See
  [the packs architecture page](docs/architecture/packs.md).

- **The vendored packs contract moves to `contract-packs-v0.1.0-rc.2` (#418).**
  Before, doc-kitty read packs with the charter's rc.1 contract, which does not
  know routing catalogs, so open-packs' `foundation` manifest read as
  unverified. Now the snapshot is at rc.2 (charter `33f3ad4`), and every
  open-packs manifest verifies. rc.2 also holds graph shards only at the pack
  root and drops the `charter.yaml` rule.

- **`scripts/generate-adr-index.mjs` rejects a command line it used to accept
  (#464).** Before, the script ignored an unknown option, ran only
  `--check-ids` when given both `--check` and `--check-ids`, and failed with a
  stack trace on a missing ADR folder or README. Now it runs the same command
  as `dockitty-adr-index`, so each of these exits 2 with a message and, for an
  argument mistake, the usage text. A stale `--check` names the command that
  fixes it: `dockitty-adr-index` from an installed package, the script path in
  a checkout. Calls with the documented options are unchanged. See
  [Consumer setup](docs/guides/consumer-setup.md).

- **The ADR index workflow fails when it cannot open its PR (#472).** Before,
  when GitHub Actions was not allowed to create pull requests, the workflow
  pushed the regenerated table to `ci/adr-index`, warned and passed. Nobody saw
  the warning, and the table on `main` lagged by twelve ADRs. Now the run fails
  with an error that names the setting a repository admin must turn on, *Allow
  GitHub Actions to create and approve pull requests*, and its summary links
  the compare page. Its permissions moved from the workflow to its one job:
  `contents`, `pull-requests` and `actions`, each `write`. See
  [Activating and operating CI/CD](docs/ops/ci-cd.md).

### Fixed

- **`links.mcp` no longer points at an MCP package that cannot be installed (#307).**
  Before, a site with `links.mcp: true` put `npm:@spec-kitty/doc-kitty-mcp` in
  `_links.mcp.href` on `/api/index.json` and in its `llms.txt` line, but that
  package is not published, so a reader who followed it got nothing. Now both
  surfaces say the server is not published yet and point at the
  build-from-source steps in
  [the MCP server quickstart](docs/guides/mcp-server-quickstart.md#build-from-source).
  `_links.mcp.title` says so too, and the `llms.txt` line now reads
  `MCP server (not published yet, build it from source: <link>): once built,
  doc-kitty-mcp --site <url> serves …`. The shape of `_links.mcp` is unchanged.
  With `links.mcp` unset or `false`, nothing is emitted, as before. Publishing
  the package is tracked in #408.

- **A clean `pnpm install` and `pnpm build` no longer change tracked files
  (#398).** Before, every build after a release restamped the committed
  glossary pages with the new toolkit version, though their content was
  unchanged, and `pnpm install` flipped the thirteen `bin` scripts of
  `@spec-kitty/doc-toolkit` from mode `644` to `755`. Now a generated page whose
  `content_hash` is unchanged keeps its whole `generated` stamp, `by` as well as
  `at`, so `by` names the toolkit version that last changed the content. This
  covers the glossary and the Gherkin feature pages. The `bin` scripts are
  committed executable. CI fails the build lane when the build leaves the
  working tree dirty. See
  [Metadata model](docs/architecture/metadata-model.md).

- **Turning on section PDFs no longer fails the build on a long section purpose
  or an excluded section (#474).** Before, a section whose `purpose` in
  `sections.yaml` ran over 180 characters failed the build with "description:
  Too big", and a folder the site excludes, or a registered section with no
  folder, still got a print document. Now the cover prints the whole purpose
  and the page description is shortened to fit. A section with no page on the
  site gets no print document, no manifest entry and no PDF. A section the
  build generates, such as the glossary, still prints. See
  [Printing and PDF](docs/guides/printing-and-pdf.md).

### Security

- **A contract lock cannot name a file outside its snapshot (#423).** Before,
  `pnpm packs:sync-contract` wrote each key of `contract.lock.json` without
  checking it, so a `../` key could write outside `--to`. Now a key with a `..`
  segment, a leading `/`, a backslash or an empty segment stops the sync before
  anything is fetched, read or written, and names the key. A `packs.contract`
  snapshot with such a key fails the build with a `[dk-packs]` error.

### Documentation

- **The example site's "Markua graceful degradation" page says it is broken on
  purpose (#195).** Before, its intro spoke in test terms ("exit 0", "NFR-002"),
  so a reader could mistake the page for a rendering bug. Now an info aside and a
  short list explain that each example is deliberately malformed, what DocKitty
  does with each kind of mistake, and where the build warning appears, with a link
  to the Markua showcase.

- **An ADR for missions and Ops pages (#346).** Before, there was only
  research and a plan for rendering a kittified repository's missions and Ops.
  Now
  [ADR-0082](docs/adr/0082-missions-and-ops-through-a-mission-status-contract-reader.md)
  records the decisions: a reader over core's mission-status contract, an
  authoritative export adapter with a file fallback labelled "snapshot,
  unverified", two producer-registry entries, publication by allow-list, and a
  leak gate.

- **ADR-0087 defines one contract for generated sections (#359).** It is
  accepted, and the code follows in later changes. Under it, every generated page
  will carry the same `generated` stamp: `by`, `at`, a new `source_digest` over
  its declared inputs (with a byte-exact algorithm and a worked example), and
  `content_hash` over the rendered page. Every producer will answer the same
  `--check` drift gate, which flags stale and hand-edited pages. Ownership stays
  with the producer registry (ADR-0083, also accepted). The ADR also says that
  `by` and `at` change only when the page does, and that doc-kitty never runs a
  producing repository's code at build time.

- **ADR-0087's drift gate names two more cases (#359).** An `unowned` verdict
  reports an expected output page whose ownership stamp was deleted or mistyped,
  which used to read as an authored page. A producer may also report a verdict
  of its own, such as the missions pages' leak check, with exit 1 and the same
  output line.

- **The toolkit's package visibility is recorded, checked on each release, and
  stated in the install guides (#466).** Before, nothing recorded whether
  `@spec-kitty/doc-toolkit` was public or private on GitHub Packages, and the
  install guides said a reader might need access to `spec-kitty/doc-kitty`.
  Now [Releasing](docs/ops/releasing.md#package-visibility) records it as
  public (decided 2026-12-12, and verified by an org owner the same day). A
  new `visibility` job in the release workflow reads the visibility with the run's token and fails on a mismatch, or warns that it
  could not verify and points at the manual check. The README, the consumer
  setup guide and the install page say any `read:packages` token installs it.
  They say a workflow's `GITHUB_TOKEN` with `packages: read` is expected to
  work, including in pull requests from forks, but that this is not verified
  yet, so a PAT secret stays the fallback. The registry choice is unchanged.
  The MCP package's visibility (#408) is not decided yet.

- **The release runbook records that the visibility check reads the setting
  (#466).** Before, [Releasing](docs/ops/releasing.md#package-visibility) said
  the release workflow's `GITHUB_TOKEN` might be refused when it reads the
  package's visibility. Now it records that a non-publishing rehearsal on
  2026-12-12 read `@spec-kitty/doc-toolkit` as public with that token, so the
  warning and the manual check are only a fallback. Installing with another
  repository's `GITHUB_TOKEN`, including from fork pull requests, is still not
  verified.

## [0.7.1] — 2026-11-11

### Added

- **`dockitty-assert-diagrams` proves a built site drew every diagram (#314).**
  Before, a site that renders diagrams at build time had to write its own check
  of the output to learn that a diagram had shipped as a code block, as a
  client-side `<pre class="mermaid">` or as a PlantUML error. Now `pnpm exec
  dockitty-assert-diagrams dist` fails on any of those, on a diagram figure with
  no `<svg>`, and on a `plantuml.com` URL. It skips redirect pages.

- **`dockitty-plantuml-guard` checks a site's PlantUML setup before the
  build (#314).** Before, the no-`plantuml.com` guard was a library a site had
  to call through an inline `node -e` script, and it read only the toolkit's
  own files. Now `pnpm exec dockitty-plantuml-guard --astro-config
  astro.config.mjs` checks the installed toolkit, the server the build will use
  (`DK_PLANTUML_SERVER_URL` or the default) and the site's config, and fails
  when any of them names `plantuml.com`.

### Changed

- **Build-mode diagrams name the Playwright version they need (#314).**
  Before, the consumer guide said build mode needs "Playwright" but not which
  package or version, so a site had to find out that it needs `playwright` at
  the toolkit's own version. Now the toolkit declares `playwright` as an
  optional peer pinned to that version (1.62.1), and the guide shows the
  install. A site that does not render diagrams in build mode installs nothing
  new. A site that does gets a peer warning when its `playwright` drifts from
  the toolkit's.

### Fixed

- **PlantUML `@startyaml` diagrams follow the site theme (#314).** Before, a
  YAML diagram rendered in PlantUML's default colours, while `@startjson` took
  the theme's node, border, text and arrow colours. Now `@startyaml` gets the
  same style block, so both data trees match the rest of the page's diagrams.

- **Mermaid `erDiagram` renders in build mode (#315).** Before, any
  `erDiagram` failed the whole build with "Cannot read properties of undefined
  (reading '0')": Mermaid writes `style="undefined;undefined"` on its
  relationship edges, and the SVG minifier threw on it. Now the build drops the
  unset style declarations before minifying, and the example site carries an
  `erDiagram` so a build-mode run covers it.

## [0.7.0] — 2026-11-08

### 💥 Breaking

- **A version label containing a dot now fails the build (#259).** Before, the
  `openapi` option accepted a label such as `v1.1`, but the renderer drops
  dots from routes, so the label advertised an address the site never served
  (`/v11/`). Now the build refuses it — for `specs[].label` and for labels
  derived by `archive.labelPattern` alike — with a pointed `[dk-openapi]`
  error. Rename it to a route-safe label such as `v1-1`. Every `section`
  segment follows the same rule: a mount point such as `reference/v1.1` is
  refused too; write `reference/v1-1`. A version labelled `index` (any case)
  is refused as well, explicit or derived from an archive: the renderer serves
  it at `<section>/index/`, but the agent index and content graph map that
  address to the section page. Pick another label. See
  [ADR-0078](docs/adr/0078-openapi-surface-matrix.md) and
  [the migration note](docs/migrations/0.6-to-0.7.md).

- **`dockitty-assert-plantuml-no-remote-include --service-container` now fails
  service setups it used to pass (#268).** Before, the check passed any
  service that refused its test include. Now, with the opt-in unset, it fails
  when the named container has: a `PLANTUML_SECURITY_PROFILE` that is missing
  or not `SANDBOX`; a security-relevant `-D` property, `plantuml.*` env key or
  `PLANTUML_PROPERTY_FILE`; a Java `@argfile`; or a local `--server` port the
  container does not publish on a matching address. An empty value for any
  flag now exits 2. To fix: set `PLANTUML_SECURITY_PROFILE=SANDBOX` on the
  service (or declare the opt-in), move PlantUML settings into the two
  environment variables, and name the container that serves `--server`. See the
  [0.6 to 0.7 migration guide](docs/migrations/0.6-to-0.7.md).

### Added

- **OpenAPI versions appear in the agent API (#257).** Before, the generated
  reference pages were invisible to agents. Now every spec version has one
  synthetic entry in `/api/index.json` (appended after the docs records, never
  ranked) and a page payload at `/api/pages/<section>/<label>.json`, carrying
  `released`, `rawDocumentUrl` and the raw document's `sha256`. Unreleased
  versions are included and marked. The content graph and the OKF bundle carry
  the versions too. See
  [ADR-0078](docs/adr/0078-openapi-surface-matrix.md).

- **`openapi.llmsOperations` lists operations in `llms.txt` (#258).** Before,
  `llms.txt` carried only one line per version. Now, when you opt in with
  `llmsOperations: true`, each version's raw document line is followed by one
  indented line per operation, `  - METHOD /path: summary`. The option is off
  by default, so an opting-out site's `llms.txt` is unchanged. Released
  operation pages are also individual search results now, findable by summary,
  method and path. The raw documents are served in `astro dev` too, so the
  `llms.txt` lines and their checksums resolve while previewing, not only in a
  built site.

- **A version switcher on every OpenAPI page, and an archive input (#259).**
  Before, the pages did not link to their siblings. Now every page carries a
  dropdown of all versions, marking the current one and unreleased ones, as
  plain links that work without scripts; from an operation page it targets the
  same operation in the other version when it exists there. A new
  `openapi.archive` option (`glob` + `labelPattern`) turns matched files, such
  as tagged releases, into versions with labels derived from the file names.

- **More OpenAPI input shapes, each published byte for byte (#260).** Before,
  only a single self-contained OpenAPI 3.x file was accepted. Now a definition
  with relative `$ref`s across local files is bundled and published as one
  file (the published bytes are the bundle, so they match no single source
  file), Swagger 2.0 documents are accepted with their original bytes
  published, and a pinned `https` URL works via `specs[].url` + `sha256`,
  fetched within bounded redirects, timeout and size, and cached under
  `node_modules/.cache/doc-kitty/openapi/` for offline builds
  (`openapi.offline` or `DOCKITTY_OFFLINE=1`). Every error starts with
  `[dk-openapi]`, names the spec version and the cause, and redacts URL query
  strings. Swagger 2.0 and remote documents must be self-contained: an
  external `$ref` in either is refused, with the same ref-count bound as every
  other input. See [ADR-0078](docs/adr/0078-openapi-surface-matrix.md) and
  [the migration note](docs/migrations/0.6-to-0.7.md).

- **Operators can let PlantUML fetch declared remote includes (#268).** Before,
  every URL include failed the build under the hardened `SANDBOX` service. Now
  `plantumlAllowExternal` (or `DK_PLANTUML_ALLOW_EXTERNAL`) accepts exactly
  three values: unset (sandbox, the default, unchanged), a list of URL prefixes
  (allowlist mode), or `internet`. The build prints the declared entries, and
  `dockitty-assert-plantuml-no-remote-include` verifies that the running service
  matches them. An entry must end in `/` and may not carry `:80/` or `:443/`.
  Most sites need no change: bundled `<C4/...>` includes work in
  the default sandbox. See [ADR-0074](docs/adr/0074-plantuml-external-include-opt-in.md)
  and [Allowing external includes](docs/guides/consumer-setup.md#allowing-external-includes).

- **Any MCP client can read a DocKitty site's published artifacts (#284).**
  Before, an agent had to fetch and stitch `/api/index.json` and
  `/api/pages/*.json` itself. Now the new `@spec-kitty/doc-kitty-mcp`
  workspace package serves them over stdio: run `pnpm pack --filter
  @spec-kitty/doc-kitty-mcp`, install the tarball, and launch
  `doc-kitty-mcp --site <url>` or `--dir <dist>`. Registry publishing is
  deferred, so the tarball is the supported form. Every site's `/api/*.json`
  also gains `buildId` (to detect a torn read) and, on the index, `sections`.
  A site that sets `links: { mcp: true }` advertises the wiring in
  `_links.mcp` and `llms.txt`. See
  [ADR-0073](docs/adr/0073-generic-mcp-server-over-published-artifacts.md) and
  the [MCP server quickstart](docs/guides/mcp-server-quickstart.md).

- **The footer links the site's machine entry points on every page.** Before, an agent had to know the paths of `llms.txt`, the agent API and the rest. Now a `Machine-readable` group lists each one the site serves, with or without a theme, and never one it doesn't. Set `footer: { machineEntryPoints: false }` to remove the group, or `{ label: '...' }` to rename it. The `<head>` RSS and `llms.txt` links follow what the site serves too, so a site with no `rss.xml` route no longer advertises one. A site that sets `starlight.head` now gets these links too, where its entries used to replace the toolkit's `head`; if it added its own RSS alternate, the page now has two.

- **A group's title can be the link to its index page (#290).** Set `sidebar: { titleIsIndex: true }` and a generated sidebar group's label links to its index page, with no "Overview" entry below it, and a separate chevron opens and closes the group. A group with no index page keeps its plain toggle, and previous and next links are unchanged. The option is off by default, and with it off Starlight's own sidebar renders as before. It cannot be set together with `sidebar.indexLabel`. A sidebar you write yourself is not changed.

- **Every published, dated page gets an Atom entry at `/api/pages/<id>.atom.xml`.** Before, a page had only a JSON record. Now the toolkit injects the route on every site, with nothing to mount, and builds a deterministic Atom entry document with the page's rendered HTML. A draft or a page with no `updated` or `generated.at` date gets none. Set `pageFormats: { atom: false }` to turn it off. A static host picks the response `Content-Type` from the `.xml` extension, so `type=entry` is guaranteed only in the link that points at the entry. A site with no `site` gets no entries and no Atom links, with one build warning, because an Atom `id` must be a stable absolute IRI. An `.mdx` page's entry has no `<content>`, a local image becomes its alt text, and characters XML 1.0 forbids are removed from Atom and RSS output. The `id` changes when the domain, `base` or slug changes.

- **Each published page links its JSON, OKF and Atom versions, in the footer and the `<head>`.** A draft, a page outside the docs collection, or a page with `agent: { discoverable: false }` has none: that opt-out also hides the links (its `source` link stays, as that is for reading the file). Only the links go: the page's JSON, Atom and OKF files are still built and served. Set `repository: { provider, repo, branch, siteDir }` to add a `source` link to the page's file on GitHub, GitLab or Bitbucket; a generated page has none, and self-hosted instances are not supported. The links are pills under the spec-kitty theme and plain links without it.

- **Pages and sections can show an icon in the sidebar (#293).** Set `sidebar.icon` on a page, or `icon` on a section in `sections.yaml` or a charter's `sections.entries`, to `fa-<name>` for Font Awesome's solid set or to the name of a Starlight built-in. A group takes its section's icon, or else its index page's. Only the icons you use reach the output, as inline SVG hidden from assistive technology, with no font file and no external request, and a page showing a Font Awesome icon carries one CC BY 4.0 licence comment. An unknown name fails the build and `validate-frontmatter`, naming the page or section. A site with no icons is unchanged. A sidebar you write yourself takes no icons, and the build warns once if any are authored.

### Changed

- **Unreleased OpenAPI versions leave the sitemap and search (#285).** Before,
  the pages of every spec version were listed and indexed like any page. Now
  the pages of a version with `released: false` are still built and served,
  carry the "unreleased" badge and their agent entries, but are held back from
  the sitemap and the search index: readers do not discover a contract that is
  not out yet, agents still resolve it. A released version is unaffected.

- **Metadata blocks start collapsed (#290).** Before, Who is this for, Related,
  External references and Glossary links used always showed in full, and on a
  page with several they pushed the content down. Now each starts closed behind a
  control with its label and count, such as "Related (3)". They open by mouse or
  keyboard, also with scripts off, start closed again on the next page, print
  open, and stay in search. Set `metadataBlocks: { collapsed: false }` to keep them
  open. See [ADR-0077](docs/adr/0077-shared-disclosure-control.md).

- **Generated sidebar groups start closed (#290).** Before, the groups of the generated sidebar were open on every page, apart from any a site had set to collapse, such as the generated API groups. Now each starts closed, except the groups on the path to the current page, which Starlight opens by itself. Set `sidebar: { collapsed: false }` to keep the old sidebar exactly. A sidebar you write yourself is not changed.

### Fixed

- **The agent index no longer names a surface the site does not mount (#290).**
  Before, `/api/index.json` linked `rss`, `bibliography`, `scenarios`, `llms` and
  `sitemap`, and each record's `self`, unless the site turned the first four off
  through `links`, so a site without one of those routes shipped a dangling link.
  Now the toolkit detects the surfaces from the site's routes at their standard
  paths, and `_links` follows that. `llms` follows the `llms.txt` route, and
  `sitemap` needs both the sitemap and `site` to be set, so a build with no `site`
  has no `sitemap` link. `IndexLinks.llms` and `IndexLinks.sitemap` are now
  optional in the contract types. An explicit `links` value still wins for
  `rss`, `bibliography`, `scenarios` and `pages`, which is how to link a route at
  another path; `llms` and `sitemap` have no override.

## [0.6.0] — 2026-11-02

### Added

- **A site can publish versioned API reference pages from its OpenAPI files
  (#244).** Before, DocKitty had no API reference: authors linked to a separate
  Swagger site or pasted the spec into a page. Now an `openapi` option in
  `defineDocKittyIntegrations` takes OpenAPI 3.0 or 3.1 files, each with a
  `label` and `released` flag, and builds reference pages at
  `/reference/api/<label>/` inside the normal frame, with version links and an
  "unreleased" badge. Each version also publishes its raw file, byte for byte,
  and an `openapi.<ext>.sha256` that `sha256sum -c` checks, and gets a line in
  `llms.txt`. The option is off by default and needs two optional peers,
  `starlight-openapi@0.27.0` and `@astrojs/markdown-satteri@0.4.4`. A bad
  path, file or label fails the build with a `[dk-openapi]` error. A strict CSP
  needs one script hash and one style-attribute hash (with `'unsafe-hashes'`). See
  [Publish OpenAPI reference pages](docs/guides/openapi-reference.md) and
  [ADR-0049](docs/adr/0049-openapi-reference-via-existing-integration.md).

- **A `kind: Schematic` page documents a JSON or YAML schema (#245).** Before,
  a schema stayed a file that readers opened in a repository. Now a page with
  `kind: Schematic` and `schematic_path: <file>` (relative to the project root,
  inside it) keeps your own Markdown as the body. The toolkit adds the
  schema description before it, then `## Diagram`, `## Properties` and
  `## Source`; a `##` heading you write with one of those names replaces the
  generated one. `$ref` within the file or to another file in the root is
  followed, and a URL `$ref` renders as a link. A bad path, a parse error, a
  non-schema file or an unresolvable `$ref` fails the build with a
  `[dk-schematic]` error. The diagram needs build-mode diagrams and the
  PlantUML service, so client mode leaves it out. The schema is published
  unchanged beside the page, and the OKF export `resource` points at it. No new
  option; `yaml` is a new dependency. See
  [ADR-0067](docs/adr/0067-schematic-pages-reference-a-schema.md).

- **A site can leave whole docs folders out of the build (#247).** Before, the
  docs loader refused any pattern but the default, so a folder you keep in git
  but do not publish (an archive, internal reports, working notes) was built,
  schema-checked and link-checked like any other. Now
  `defineDocKittyIntegrations({ exclude: ['archive', 'plans/engineering-notes'] })`
  leaves those folders out of the loader, the routes, the sidebar, search, the
  sitemap, `rss.xml`, `llms.txt`, the agent API and the ADR Hub, and
  `validate-frontmatter` and `check-links --strict` skip them. Entries are
  folder paths relative to `docsDir`, with no globs, and each must exist with the
  same letter case. A link or `related:` ref from a published page into an
  excluded folder is reported as "target is excluded from the site";
  `assert-no-broken-links` and `generate-adr-index` take a new `--docs <dir>`
  option to read the list. Without `exclude` nothing changes. See
  [ADR-0070](docs/adr/0070-excluded-folders.md).

- **Date-named ADRs get real ids, order and status (#248).** Before, an ADR's
  id was always its leading four digits, so `2026-03-09-1-slug.md` read as
  `2026`. Its status came only from a body `## Status` section, and its date only
  from `updated`. Now a docs tree can set `adr.id` in `docs/_meta/charter.yaml`:
  `preset: date-seq` reads `2026-03-09-1` and orders by date, then by sequence
  number (`-2` before `-10`), and `pattern:` takes a regex with a named `id`
  group. When an ADR has no body `## Status`, its frontmatter `status` is shown,
  and when it has no `updated`, its frontmatter `date`. The generated ADR index
  and the hub's ADR cards still share one extractor. Without the axis nothing
  changes. `generate-adr-index.mjs` reads the charter next to `--dir`, or the
  one under the new `--docs-root`. See
  [ADR-0069](docs/adr/0069-configurable-adr-id-and-frontmatter-status.md).

- **Old `.html` URLs keep working after a move from DocFX (#249).** Before,
  an Astro redirect keyed on `/a/b.html` was written as the folder
  `dist/a/b.html/index.html`, which a static host does not serve at
  `/a/b.html`. A key `/a/b/index.html` replaced the live page `/a/b/` with a
  folder, and the redirect-coverage gate could not check `.html` URLs at all.
  Now the `legacyHtmlRedirects` option of `defineDocKittyIntegrations`
  (`{ '/a/b.html': '/a/b/' }`, without the base) writes a flat
  `dist/a/b.html` stub after the build. The stub is `noindex`, has a canonical
  link to the target, and is not in the sitemap, `llms.txt` or the agent API.
  It works at the domain root and under a base path, and chains in the map are
  shortened to one step. The gate looks up a baselined `.html` URL as that
  file, follows chains, and fails on a missing stub or a dead target.
  `--declared-redirects` may now be repeated. The new
  `dockitty-generate-legacy-redirects` command writes the mechanical map
  (`x.html -> x/`, `x/index.html -> x/`) from a committed list of old URLs. See
  [ADR-0071](docs/adr/0071-legacy-html-redirects-as-flat-stubs.md) and
  [Keeping .html URLs](docs/migrations/legacy-html-urls.md).

- **GitHub alert blockquotes render as Starlight asides (#250).** Before, a
  `> [!NOTE]` blockquote rendered as a plain quote that started with a literal
  `[!NOTE]`, and converting it to `:::note` broke the page on GitHub. Now, with
  the new `githubAlerts: true` option, a top-level blockquote that opens with
  `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]` renders as
  the matching native aside: note, tip, note titled "Important", caution titled
  "Warning" and danger titled "Caution". They share the theme and accessible
  name of `:::note` and the Markua callouts. A plain quote, an unknown
  `[!X]` marker and a deck page are unchanged. Off by default, so existing
  sites render as before. See
  [ADR-0068](docs/adr/0068-github-alerts-as-starlight-asides.md).

- **The link and frontmatter checks can leave a folder out.** Before, a folder
  of files that are not pages, such as changelog fragments in a repository's own
  `docs/`, could only be left out through a built site's `exclude` option. Now
  `dockitty-check-links` and `dockitty-validate-frontmatter` take
  `--exclude <folder>`, once per folder. The folder must exist inside one of the
  roots, or the command exits with status 2. See
  [ADR-0072](docs/adr/0072-parallel-landing-without-shared-files.md).

### Changed

- **An Astro `redirects` key that ends in `.html` fails a static build
  (#249).** Before, it built a folder that a static host does not serve at that
  URL, or replaced a live page. Now a static build (`output: 'static'` with
  `build.redirects` on) stops and names each key. Move those entries to
  `legacyHtmlRedirects`, without the base on the target. A server-output
  (adapter) site, or one whose adapter sets `build.redirects: false`, keeps its
  `.html` keys: Astro writes no files for them, and the adapter (or Astro at
  request time) answers them. A key that is also a `legacyHtmlRedirects` source
  fails in every mode.

- **An `adr.id` pattern may be written in upper case (#271).** Before,
  `pattern: '^(?<id>ADR-\d+)-'` matched no ADR, because the pattern runs
  against the lowercased file name, and then (#269, never released) failed at
  charter load. Now such a pattern is matched case-insensitively, so it reads
  `ADR-12-Use-X.md` on the hub and in the generated index alike. The id shows
  lowercased (`adr-12`), so it agrees with the page's URL. Escapes such as `\D`
  and `\W`, group names and back-references keep their meaning. A lower-case
  pattern compiles exactly as before. See the amendment note in
  [ADR-0069](docs/adr/0069-configurable-adr-id-and-frontmatter-status.md).

- **The ADR index is regenerated after merge, not in each PR.** Before, every
  PR that added an ADR also added a row to the table in `docs/adr/README.md`,
  and CI failed a stale table, so parallel PRs conflicted on it. Now a bot PR
  regenerates the table after merge, and CI checks per PR only that no two ADRs
  share a number, with the new `generate-adr-index.mjs --check-ids`. See
  [ADR-0072](docs/adr/0072-parallel-landing-without-shared-files.md).

- **Changelog entries are fragment files.** Before, every PR added its entry
  to the one `[Unreleased]` section of `CHANGELOG.md`, so parallel PRs
  conflicted on the same lines. Now a PR adds one file under `docs/changelog/unreleased/`, and
  `pnpm changelog:release <version>` writes the fragments into the version
  section at release time. Released history is unchanged. The example site
  shows pending fragments as Unreleased. See
  [ADR-0072](docs/adr/0072-parallel-landing-without-shared-files.md).

- A large JSON diagram stays at the size PlantUML drew it, and selecting it
  opens the same drawing centered at full size.

- **CI is ready for a merge queue, and a PR can pause its CI.** Before, CI ran
  only on pull requests and pushes, so a merge queue would have waited forever
  for `ci-ok`. Now `ci.yml` also runs on `merge_group`, and a PR labelled
  `pr:pause-ci` skips every lane with `ci-ok` red until the label goes. The CI
  helper tests run in CI, and a change to `.github/scripts`, `.github/actions`
  or `.github/filters.yml` runs every lane. See
  [ADR-0072](docs/adr/0072-parallel-landing-without-shared-files.md).

### Security

- **The PlantUML render service is pinned by digest and refuses remote
  includes (#251).** Before, every workflow ran the floating
  `plantuml/plantuml-server:jetty` tag, so a re-tag silently changed the renderer.
  The server also ran with its default `INTERNET` profile, so a diagram with
  `!includeurl` (or an `!include` of a URL) was fetched at build time. Now
  `ci.yml`, `deploy.yml` and `update-a11y-baselines.yml` run
  `jetty-v1.2026.9@sha256:065c66ad…` with `PLANTUML_SECURITY_PROFILE=SANDBOX`.
  Such a diagram renders as an error and fails the build. A new bin,
  `dockitty-assert-plantuml-no-remote-include`, proves this against a live
  service, and CI runs it before building: it serves a canary, checks that the
  canary is reachable from inside the service container, and requires the
  `!includeurl` and `!include <url>` fixtures to be refused with zero canary
  requests. The consumer guide now shows the hardened service block. To adopt
  it, copy that block; a diagram that includes a URL or a local file will then
  stop the build.

### Documentation

- **The setup guide says how to write redirect targets for a site at the domain
  root (#261).** Before, a config that built its Astro `redirects` targets as
  `` `${BASE}${to}` `` with `BASE = '/'` produced `//new/`, which a browser reads as
  a link to another host. The guide now says to use `''` at the root or strip the
  trailing slash, and the example config strips it.

## [0.5.0] — 2026-10-25

### 💥 Breaking

- **`validate-frontmatter` requires `kind` on every page again (#219).**
  Before, the gate accepted a page without `kind` (since #38), while the
  convention, ADR-0009 and the charter said it was required. Now a page without
  `kind` fails with `` `kind`: required ``, the bundle-root `README.md`
  included. The build still renders such a page, and an unknown `kind` value
  still only warns. To keep the old behaviour, list `kind` under
  `required_fields.optional` in `docs/_meta/charter.yaml`. See
  [ADR-0065](docs/adr/0065-kind-required-again.md) and
  [Upgrading from 0.4.0 to 0.5.0](docs/migrations/0.4-to-0.5.md).

### Changed

- **On screens wider than the frame, the sidebar tint now reaches the screen edge
  (#224).** Before, above the 120rem default cap the sidebar panel's tint started
  at the frame edge, so it looked like a block floating 320px in under a header
  that runs edge to edge. Now the panel's tint runs out to the viewport's start
  edge, as the header bar does, and its links stay on the frame. Nothing changes
  at or below 1920px, or on a full-width frame. Recorded in
  [ADR-0066](docs/adr/0066-sidebar-tint-bleeds-past-the-frame.md).

### Fixed

- **The table of contents rail no longer jumps across the page on a slow first
  paint (#223).** Before, if the browser painted before the reading pane was
  parsed, the rail (or, collapsed, its 1px line) was drawn next to the left
  sidebar and then jumped to its place, a layout shift of about 0.25. Now it is
  in its final place in every paint. Nothing moves once the page has loaded.
- **The collapsed reading column clears the rail toggle under any frame cap
  (#220).** Before, a site that capped the frame between 72rem and 84rem and was
  viewed on a wider screen had the collapsed column run 7px under the toggle.
  The column's end padding is now worked out from the width of the row the pane
  and rail share, not from the viewport. The default frame is unchanged.
- **The load-shift layout test no longer flakes (#222).** It counted shifts
  from Starlight's own markup still parsing in, and failed in about a quarter of
  runs under parallel load. It now paints the whole page first, then runs the
  enhancement and counts every shift, still requiring exactly 0, with a
  positive control that proves a real shift is caught. It runs against the
  published build again.
- **Agent page records now give an absolute `source` (#236).** Before, on a
  site with a base, `source` was a site-relative path that returned a 404.
  Now it is absolute, includes the base, and equals `_links.self.href` and the
  `source` in the agent index.
- **OKF export links work on sites with a base (#237).** Before, links between
  pages and links to site files lost the base or pointed one folder too deep.
  Now `.md` links resolve against the linking page and become bundle paths, and
  other site links carry `<site><base>`. `--site-url` takes the origin and the
  export adds the base. The advisory link check also reports unresolved relative
  links.
- **OKF export keeps the prose of section `README` files (#238).** Before, the
  export dropped the body of a section `README`, so its text and links were
  missing from the bundle. Now a `README` with body text is written as a page at
  `<id>.md`, such as `guides/README.md`, with its links rewritten. The section
  `index.md` stays a strict OKF entry list and lists that page first. A
  `README` with no body exports as before.
- **Written-out and numeric dates read the same on every build machine
  (#234).** Before, a non-ISO value with no zone, such as `updated: May 1,
  2024` or `1/2/24`, was read in the build machine's time zone, so the same
  source gave different instants, feed order and agent-API dates. In
  Pacific/Auckland, `May 1, 2024` became `2024-04-30T12:00:00Z`. Now it is read
  as UTC, like an ISO value with no zone, and so is a rolled-over one such as
  `2024-04-31T10:00`. A value that names its zone (`GMT`, `UTC`, `Z`, `EST`, or
  `+0200` after the time) keeps it. The gate still recommends
  `YYYY-MM-DDTHH:MM:SSZ`.
- **The example's Cucumber report regenerates byte-identically (#231).**
  Before, every regeneration of `example/reports/cucumber.ndjson` was a diff of
  hundreds of lines, from machine details, timestamps and random ids. Now
  `src/scripts/normalise-cucumber-report.mjs` fixes them: meta, timestamps (to
  a named `--at` instant), durations, ids, and the run directory in stack
  traces. `PROVENANCE.txt` ends the procedure with it, and a test fails if the
  committed report is not normalised.
- **Decision-index lock files are no longer tracked (#232).** Seven older
  missions still tracked a transient `kitty-specs/**/decisions/index.json.lock`.
  They are removed from the index; the `.gitignore` rule keeps them out.

## [0.4.0] — 2026-10-19

This release moves the toolkit to Astro 7.4 and Starlight 0.42.6, and needs
Node 22.22.0 or later. Pages render as they did on 0.3.0: heading anchor links
stay off and the HTML keeps its whitespace. Readers get a full-window view for
diagrams and images, a draft notice on draft pages, and a sidebar that no longer
jumps. Authors get Gherkin authoring aids and a `Specification` layout for
feature pages. Every build publishes a content graph and an OKF export bundle,
and the agent API is now version 3. The page frame is capped at 120rem by
default. The release removes what 0.3.0 deprecated, so committed generated pages
must be regenerated once, and it rejects a date field that is not a date.
**Upgrading from 0.3.0: read the Breaking section and the
[0.3 to 0.4 migration guide](docs/migrations/0.3-to-0.4.md) first.**

### 💥 Breaking

- **Install Astro 7, Starlight 0.42 and `@astrojs/markdown-remark` 7, on Node
  22.22.0 or later (#119, #144, #145, #146).** Before, the toolkit needed
  Astro 5 and Starlight 0.32. Now its peer ranges are `astro >=7.2.10 <8`,
  `@astrojs/starlight >=0.42.0 <0.43.0` and `@astrojs/markdown-remark >=7.3.0
  <8`, and `engines.node` is `>=22.22.0`. Run
  `pnpm add astro@^7.4.0 @astrojs/starlight@^0.42.6 @astrojs/markdown-remark@^7.3.3`
  and use Node 22.22 or later locally and in CI. The toolkit sets Astro's
  Markdown processor to `unified()` itself (ADR-0060), so remark and rehype
  plugins you add through `markdown.remarkPlugins` / `rehypePlugins` keep
  working; do not set `markdown.processor` yourself. Astro 7 and Starlight 0.42
  bring their own breaking changes for code you wrote outside the toolkit, such
  as your own components or pages; see their upgrade guides.
- **Build schema extensions on zod 4 via `astro/zod`: the exported docs schema
  (`./schema`) is now a zod 4 schema.** Before, it was built on zod 3. Now it
  imports from `astro/zod`, and `.default(...)` becomes `.prefault(...)`
  semantics (the default is parsed through the schema, not returned as is). If
  you extend `docKittyDocsSchema` with your own fields, import `z` from
  `astro/zod` and write them for zod 4; a zod 3 schema no longer composes with
  it.
- **Read the producer from `generated_by`: `api/scenarios.json` no longer has
  `generated_from`, and its `version` is `"2"` (#183).** Before, every record
  carried `generated_from: "doc-kitty/gherkin"` next to `generated_by`, with
  `version: "1"`. Now `generated_from` is gone and `version` is `"2"`; nothing
  else in the record moved. Clients that read `generated_from` or pin version
  `"1"` need updating.
- **Regenerate committed Gherkin and glossary pages once: the 0.3.0 stamps now
  fail the frontmatter check (#210).** Before, a page stamped with the
  unversioned `generated.by: doc-kitty/gherkin` or `doc-kitty/glossary`, or
  with a `sha256:` hash in `generated.at`, was still treated as generated. Now
  such a stamp is retired: the page is no longer exempt as a generated page,
  and `dockitty-validate-frontmatter` fails it with a message that names the
  regeneration step. Run `dockitty-generate-feature-pages` for Gherkin pages,
  and `astro build` (or `astro dev`) for glossary pages; both still own and
  overwrite pages with a retired stamp, and write the versioned
  `<producer>/<version>` stamp with `content_hash`. Commit the result.
- **Read `updated` as a full UTC timestamp in the agent API, now version 3
  (#177).** Before, `api/index.json` reported `version: "2"` and each page's
  `updated` as a date such as `2026-10-18`. Now it reports `version: "3"` and
  `updated` as `2026-10-18T00:00:00Z`. Agents or scripts that pin the version
  or parse a date-only value need updating. Nothing else in the record moved.
- **Produce the Gherkin report before every CI docs build, or set
  `gherkin.results.required: false` (#166).** Before, a missing
  `gherkin.results` report only logged a warning and the site built without
  results, so a CI job could publish a site with no results unnoticed. Now, when
  the `CI` environment variable holds anything other than empty, `false` or `0`,
  a missing report stops the build and the message names the report and the
  opt-out. GitHub Actions sets `CI=true` in every job, so preview and docs-only
  jobs without a report are the ones that fail. Run Cucumber in the same job
  first, or download its report as an artifact. For jobs that never run the
  tests, set
  `gherkin: { results: { report: 'reports/cucumber.ndjson', required: false } }`
  and they warn as before. Local builds still warn only. An unreadable or
  malformed report fails as it did.
- **The page frame is capped at 120rem by default (#205).** Before, the frame
  spanned the viewport unless a site set `--dk-width-frame`. Now the default is
  `120rem`. Viewports of 1920px and narrower look as before. On a wider
  viewport the frame is 1920px wide and centred: at 2560px a rail page has
  192px beside the column instead of 512px. To keep a full-width frame, set
  `:root { --dk-width-frame: 100%; }`. A site that already sets the token is
  unaffected. See
  [Cap the page width](docs/guides/consumer-setup.md#cap-the-page-width) and
  [ADR-0064](docs/adr/0064-default-frame-cap.md).
- **Write every date as a date, not a bare number or a short string: the build
  and the frontmatter gate now reject what they accepted before (#227).**
  Before, the build took anything JavaScript's `Date` could parse for `updated`,
  `stale_after`, `generated.at` and `verified[].at`, and the gate passed `1`,
  `"1"`, `"2024"` and `20241001` with a warning, so `updated: 1` built and
  published a wrong date. Now a value must have a date shape and `Date` must read
  it: a YAML date, ISO-8601, `YYYY-MM`, a string with a month name and a number,
  or one with three or more numeric groups (the last three draw a `nonIso`
  advisory). Numbers, `"1/2"`, `"abc 2024"`, `"2024.5"` and `18/10/2026` fail,
  in both, with a message that names the field and `YYYY-MM-DDTHH:MM:SSZ`. A
  retired `sha256:` stamp in `generated.at` is also rejected by the build, where
  only the gate did before. To list every page in one pass, run
  `dockitty-validate-frontmatter docs`, then fix each, for example
  `updated: 2024-10-01T00:00:00Z`. See the
  [ADR-0059 note](docs/adr/0059-content-graph-and-okf-alignment.md#per-output-dates-and-the-date-shape-rule-226-227).

### Added

- **Readers can expand diagrams and images to the full window again (#185).**
  Before, sites built on the toolkit drew diagrams and images at page width
  with no way to enlarge them; the older portal sites had a lightbox that the
  toolkit never carried over. Now every diagram has an expand button, and every
  image in page content expands on click or Enter. It opens in a modal that
  closes with Esc, the close button or a click outside, and focus returns to
  where it was. It is on for every site, with no option and no new dependency.
  Its labels are English only for now (#161).
- **Every build publishes `api/content-graph.json` (#176).** Before, an agent
  or tool that wanted the site's structure fetched one JSON file per page, and
  nothing held the reverse edges. Now one file lists every published page,
  persona, catalog entry and external resource, plus each frontmatter relation
  between them (`related`, `audience`, `cites`, `in-section`, `derived-from`).
  It is built by the same resolvers as the rendered blocks, sorted for
  identical bytes on every build, linked from `api/index.json`, and drafts stay
  out. The artifact gate fails on any edge that points nowhere.
- **Export a plain OKF v0.2 bundle (#178).** Before, OKF readers saw a DocKitty
  site as unconnected pages, because they only follow body links. Now every
  build writes `dist/okf/`, and `dockitty-export-okf` writes the same bundle on
  demand. Relations become `/`-prefixed body links, links to pages point at
  bundle paths, index files take OKF form, and `doc_status`, `updated` and
  authors map to OKF `status`, `generated` and actors. A built-in checker
  (`--check`) verifies OKF §11. Drafts are left out.
- **Translate the sidebar "Overview" label, or set it once (#161).** Before, the
  index entry of a nested group read "Overview" in English on every site. Now the
  word is the UI string `dockitty.sidebar.indexLabel`: translate it in your
  Starlight `i18n` files and each language shows its own word. To set one label
  for all languages, use `defineDocKittyIntegrations({ sidebar: { indexLabel:
  'Intro' } })`; it wins over the translation. The `sidebar` option accepts
  either the Starlight sidebar array you may already pass or this
  `{ indexLabel }` object; an unknown key or a blank label stops the build.
  Previous and next links keep the page title. With neither set, your sidebar is
  unchanged.
- **A stale report now says so on a single scenario (#166).** Before, a
  `::gherkin{src=… scenario=…}` include showed nothing when the report was made
  from another version of the file, so the missing result looked like a gap.
  Now its result line reads "Results not shown: the test report was made from a
  different version of this file."
- **A hand-mounted scenarios route without results warns (#166).** Before, a
  site with its own `src/pages/api/scenarios.json` route that called
  `scenarioIndexRoute()` without `results` served an index with no results and
  no sign why. Now, while `gherkin.results` is set, the build logs one warning
  per `astro build` and one per `astro dev` run, naming the route file and the
  value to pass.
- **Follow `_links` through the agent API instead of building URLs (#103).**
  Before, `api/index.json` and the per-page records held no links, so an agent
  had to know the URL scheme. Now the index links to itself, `llms.txt` and the
  sitemap, plus the feed, bibliography and scenarios routes you mount. Each
  record links to its per-page JSON, its HTML page and its related pages, and a
  per-page record also links up to the index. The keys are additive; the index
  `version` is `'3'` because of the `updated` change (#177). The `links` option on `agentIndexRoute` and
  `agentPageRoute` defaults to all on, as in the worked example; pass `false`
  for a surface your site does not mount. If you mount the index elsewhere,
  pass `indexPath` to both routes, and keep it ending in `/api/index.json`.
  `pnpm assert:artifacts` now fails when a `_links` href in `dist/api/` points
  at a file the build did not produce. See
  [ADR-0058](docs/adr/0058-build-state-owner-and-config-split.md).
- **Point the build check at a moved agent index with `--index-path` (#172).**
  Before, `assert:artifacts` read only `dist/api/index.json`, so a site that
  mounts the index elsewhere (`indexPath: '/v2/api/index.json'`) could not run
  the check. Now `assert:artifacts --index-path v2/api/index.json` moves every
  index check to that file. The path is relative to `dist` (without the site
  base). The check takes the base from the index's `self` link and follows
  `_links` to other JSON files wherever they sit. One leading `/` is ignored; a
  value containing `..`, an empty value, or a drive or `//` path exits 2.
  Without the flag, nothing changes.
- **Set a glossary context once per folder with
  `gherkin.defaultGlossaryContext` (#197).** Before, a generated feature page
  got `glossary_context` only from a `@dk:context` tag on each feature. Now a
  map such as `{ shipping: 'shipping', 'shipping/eu': 'customs' }` gives every
  page under a source folder its context. The longest matching folder wins,
  compared by whole folder name, and a feature's own `@dk:context` tag still
  wins over it. The drift gate takes the same map as repeated
  `--default-glossary-context <dir>=<context>` flags. A key that matches no
  feature folder warns, and the site build warns about a context the glossary
  does not define (ADR-0061).
- **Turn on the imperative-step lint with `gherkin.lint.imperativeSteps`
  (#196).** Before, nothing checked for steps
  such as `When I click "#book-button"`. Now, when the option is on, the build
  warns about each Given or When step that names a UI action (click, tap, fill
  in, …) or quotes a CSS selector, on generated feature pages and in-page
  `gherkin` fences. It is off by default, never fails a build and never changes
  a page. `verbs`, `extend` and `keywords` adjust the phrase list and scope.
  Includes, `gherkin raw` fences and non-English features are not checked
  (ADR-0061).
- **Silence the imperative-step lint with `@dk:allow=imperative` (#196).** The
  tag works on a
  Feature, a Rule or a Scenario, and is the first `@dk:` tag read below
  Feature level. Any other value warns (ADR-0061).
- **Feature pages show their tags and source in a header card (#198).** The
  new base-kind `Specification` layout renders a labelled card above the
  scenarios.
  The source is a link when the site sets `sourceUrlPrefix`. The "On this page"
  list stays the scenario list, and the results summary stays in the body. A
  theme opts out by mapping `layouts.Specification` to `Default.astro`
  (ADR-0062).
- **Every draft page shows a draft notice (#198).** Before, a draft page looked
  exactly like an active one. Now a draft page of any kind shows "Draft. This
  page is a work in progress and may change." under its title when drafts are
  built. The site root is never shown as a draft, and out-of-frame slide decks
  are not covered (ADR-0062).
- **The current sidebar entry is revealed before first paint (#203).** Before,
  the reveal ran from a head script after the page had loaded. Now `Sidebar` is
  the toolkit's sixth carrier: it renders Starlight's own sidebar unchanged and
  then the script that reveals the current entry. Like the other carriers, it
  replaces a `Sidebar` override passed through `starlight.components`. A
  Starlight plugin that overrides `Sidebar` still wins over the carrier, and the
  reveal is then lost: such a plugin must render the toolkit's `Sidebar`. See
  [ADR-0063](docs/adr/0063-sidebar-carrier.md).
- **The accessibility lane also checks the published sidebar (#200).** Before,
  it measured only the drafts-on build, so the sidebar readers see was never
  checked. Now CI also serves `example/dist-nodrafts` to two more Playwright
  projects, `published-light` and `published-dark`, which run the sidebar
  specs. A new spec checks that draft entries appear only in the drafts-on
  sidebar and that previous and next links skip drafts in the published build.
  The server stops when the dist and the draft mode it was given disagree.
- **Every machine surface is compared across builds (#201).** The sitemap,
  RSS feed, `llms.txt` files, `api/` JSON, the OKF bundle and the Pagefind
  index must be byte-identical between two builds with the same draft setting.
  Between the drafts-on and drafts-off builds only the drafts' own page records
  may differ. Each surface must match at least one file, so a renamed surface
  fails the check instead of dropping out.
- **The page chrome has an explicit target-size check (#202).** Every link and
  button in the header, sidebar, rail and footer must be at least 24 by 24 CSS
  px, or meet the WCAG 2.2 spacing exception. It runs at 1280px and 1920px with
  the rail expanded and collapsed, and on a phone with the menu open.
- **The column on a page with a rail and no sidebar is checked to be centred
  (#199).** Before, this was a code-review item. Now a Playwright spec measures
  it at each width, with the rail expanded and collapsed.
- **The stock-header fixture has a stamp, and `pnpm fixture:stock-header`
  recaptures it (#207).** The fixture that the `Header` carrier is compared
  with is now captured from a build with the carrier switched off, so it is
  Starlight's own header. `stock-header.meta.json` records the Starlight and
  Astro versions and the `compressHTML` setting it was captured with, and a fast
  test names the field that no longer matches and the command to run.

### Changed

- **The toolkit sets Starlight `markdown.processedDirs` itself.** Before, only
  `src/content/docs` got Starlight's Markdown processing. Now the docs root is
  listed first, any directory you list under `starlight.markdown.processedDirs`
  follows, de-duplicated, and your other `markdown` options are merged in.
- **The scenarios API names its producer in `generated_by` (#182).** Before,
  `api/scenarios.json` named its producer only as
  `generated_from: "doc-kitty/gherkin"`, while the generated feature pages'
  stamp says `doc-kitty-gherkin/<version>`. Now it carries
  `generated_by: "doc-kitty-gherkin/<version>"`, an OKF tool actor matching
  that stamp. `generated_from` is removed in this same release (#183, see
  Breaking).
- **Metadata follows OKF v0.2 (#177).** Before, `updated` was a date,
  `okf_version` sat only on the root index, and authors were email addresses.
  Now `updated` and `stale_after` take UTC timestamps
  (`2026-10-18T09:30:00Z`), every index declares `okf_version: "0.2"`, and
  `authors`, `generated.by` and `verified[].by` use OKF actors (`human:<id>`,
  `<tool>/<version>`, `process:<id>`). Old forms still build, with a warning
  from the doc checks. Generated Gherkin and glossary pages name the tool and
  version that wrote them, and keep `generated.at` unchanged until their
  content changes. Date-times without a zone are now read as UTC; before they
  were read in the build machine's local time, so such values may shift by its
  offset. Newly scaffolded pages carry a `generated:` stamp that records
  provenance only and grants no generated-page exemption. The metadata model
  documents how `doc_status` maps to OKF `status`.
- **The env reader honours `vite.envDir` and `--mode`, so drafts follow the
  files your build uses (#115).** This affects sites that set `vite.envDir` or
  build with a custom mode. Before, DocKitty read `.env*` files only from the
  site directory and always used `production` (or `development` for `astro
  dev`), so `DK_PUBLISH_DRAFTS` in `envDir`, or in `.env.staging`, was ignored.
  Now a relative `envDir` is read from the site directory, `envDir: false` reads
  no files, and `--mode staging` reads `.env.staging`. The mode `local` is
  refused, as in Vite. The process environment still wins. The gates follow
  your config's `envDir`; `dockitty-assert-build-artifacts` and
  `dockitty-check-redirect-coverage` without `--docs` stop when the config
  mentions `envDir` unless you pass `--env-dir <dir|false>`. Sites with neither
  setting are unchanged.
- **Heading anchor links stay off, as on 0.3.0 (#144).** Starlight 0.34 and
  later add a link icon to every heading by default. The toolkit sets
  Starlight's `markdown.headingLinks: false`, so headings, decks and the
  accessibility baselines look as they did. To turn the anchors on, pass
  `starlight: { markdown: { headingLinks: true } }` to
  `defineDocKittyIntegrations`.
- **The toolkit sets `compressHTML: true`, overriding your own setting
  (#145).** Astro 7 defaults to `compressHTML: 'jsx'`, which drops the
  whitespace between inline elements, so copied text and search excerpts read
  "status:activeUpdated". The toolkit's integration pins `compressHTML: true`,
  the pre-Astro-7 output, and it runs after your `astro.config.mjs`, so a
  `compressHTML` you set there has no effect. A configurable option may follow.
- **A build with broken docs pages stops at the first one (#119).** Before, the
  build listed every docs page with invalid frontmatter in one run. Astro 7's
  content sync stops at the first invalid entry, so you now see one page per
  run. Run `dockitty-validate-frontmatter docs` first to see them all at once.
  Render errors, such as a broken Gherkin fence, also stop the build at the
  first page, and the frontmatter check does not find them; the old
  "N Gherkin error(s) on M pages" summary is no longer printed.
- `RouteShapingOptions` no longer has `unpublishedDirs` or `unpublishedPaths`;
  the withheld drafts now travel in a per-config build state. The type is an
  internal seam, not supported API.
- **Draft pages gain one `p.dk-draft-notice` in their HTML (#198).** Pages that
  are not drafts are unchanged.
- **Existing `@dk:context` tags are now checked against the glossary (#197).**
  Before, a tag naming a context the glossary does not define was silently
  ignored for disambiguation. Now the site build warns about it, even on a site
  that does not set `defaultGlossaryContext`. The warning never fails the build
  or changes a page.
- **Feature pages use the `Specification` layout by default.** Before,
  `kind: Specification` fell back to the `Default` layout. Now it uses the new
  layout, so pages with tags or a source gain the card.
- **The example site maps its shipping and HR folders to glossary contexts.**
  The three shipping features no longer carry `@dk:context=shipping`, and the
  HR page now resolves `policy` to the HR definition. The example also turns on
  the imperative-step lint, with zero warnings.
- **The column shift between pages with and without a rail is intended
  (#204).** A page without a rail starts its column further along, by 144px
  from a 1600px viewport. Stock Starlight shifts too, and reserving a rail on
  every page was rejected. See
  [Collapsible TOC rail](docs/architecture/collapsible-toc-rail.md#rail-and-no-rail-pages-the-column-shift-is-accepted).
- **The sidebar reveal script moved from `head` to the `Sidebar` carrier.** It
  is now one inline script right after the sidebar markup, and the `head`
  entry is gone.

### Fixed

- **Every RSS item has a `<pubDate>` (#190).** Before, generated Gherkin
  feature pages and glossary pages, which carry no `updated`, were feed items
  with no date, so feed readers sorted them unpredictably. Now an item takes its
  date from `updated`, else from the page's `generated.at` stamp, and the feed
  is ordered by that date. A page with neither is left out of the feed, with a
  build warning. A generated page without `updated` is dated by its
  `generated.at`, so it moves in the feed when the generator regenerates it.
- **Every page has exactly one `<h1>` (#191).** Before, a page whose body
  started with `# Title` rendered two: Starlight's title and the body heading.
  Now the first body H1 that repeats the frontmatter `title` is removed,
  wherever it sits, and links to its anchor still work. Any other body H1
  becomes an H2, so the title stays the page's only `<h1>`. Slide decks are
  unchanged. You do not need to edit your Markdown.
- **Shared links show a full card on Slack, WhatsApp and LinkedIn (#180).**
  Before, the spec-kitty theme's share image was an SVG, which those platforms
  do not show, and the card carried no image size or type. Now every page's
  `og:image` is a 1200x630 PNG with `og:image:width`, `og:image:height` and
  `og:image:type`, and the site-wide card's alt text is the site title. A page
  whose `social_thumb` or `hero_image` is an SVG gets the site-wide card, with a
  build warning. A theme whose `assets.socialImage` is an SVG gets the toolkit's
  default card, with a warning to give it a PNG or JPEG.
- **Generated hub pages no longer appear as RSS items (#127).** Before, the
  section and folder indexes the Gherkin generator writes, and the generated
  glossary index, showed up in `rss.xml` with no news of their own. Now
  generated hubs stay out of the feed; authored hubs are unchanged.
- **The home page's address no longer redirects (#188).** Before, the home
  page's canonical URL, its `og:url` and its sitemap entry had no trailing
  slash (`…/doc-kitty`), and GitHub Pages answered that address with a 301.
  Now all three end in `/`. This reverses the 0.2.x choice of a slash-less
  root sitemap entry; every other page is unchanged.
- **Footer "Back to top" jumps to the top again (#187).** Before, it linked
  `#top`, an anchor no page has. Now it links `#_top`.
- **`llms.txt` no longer has an empty heading (#189).** Before, the root group
  was headed `## ` when the section registry had no root label. Now it is
  `## Overview`.
- **`astro dev` shows the theme and the favicon on every request (#170).**
  Before, a theme stylesheet request with a query such as `?inline` rendered
  the page unthemed, and a site with a `base` got a 404 for its favicon at the
  path without the base. Built sites were never affected.
- **Glossary links on Markua pages match the build (#113).** Before, the page's
  "terms used" block re-read a Markua page without the Markua passes, so its
  links could differ from the page's. Now it replays them when `markua: true`.
- **A second DocKitty config in the same process (for example a test suite) no
  longer inherits the first config's draft-publication setting (#167).** Before,
  `defineDocKittyIntegrations` left the first config's internal environment
  values in place, so the second config read the first one's setting. Now each
  config starts with those values cleared. Production builds, which define one
  config per process, were not affected.
- **The build gates now follow the `envDir` of an imported base config, and a
  broken config stops them (#173).** Before, `assert-build-artifacts` and
  `check-redirect-coverage` searched the config's text for `envDir`, so a value
  set in an imported base config went unseen and a comment could trigger a
  failure. Now `assert-build-artifacts`, `check-redirect-coverage` and
  `check-links` evaluate `astro.config.*` and honour the base config's
  `envDir`. They exit 2 when the config will not evaluate, times out, or is not
  the config that decides the site root. `--astro-config` picks the config;
  `--env-dir <dir|false>` skips evaluation. An `envDir` set in an integration's
  `updateConfig` hook, and configs that vary by build mode, are still not seen.
- **A retired generator stamp names the right regeneration step (#210).** The
  frontmatter error for a retired glossary stamp pointed at the Gherkin
  generator. Now it names `dockitty-generate-feature-pages` for Gherkin pages
  and a site build for glossary pages.
- **The Markua showcase no longer requests a missing image (#194).** Before,
  its web-image figure loaded `https://example.com/mac.jpg`, which does not
  exist. Now it loads the site's own `macintosh.svg` by its absolute site URL,
  so it still shows web-URL passthrough. `dockitty-assert-no-broken-links`
  takes an opt-in `--no-external-images` (with `--allow-image-host <host>`)
  that fails a built `<img>` loaded from another host, or a same-site absolute
  image missing from the build, without fetching anything; the example's
  `pnpm assert:no-broken-links` turns it on.
- **The sidebar no longer jumps on a first visit (#203).** Before, the sidebar
  painted at the top and scrolled to the current entry only after the whole
  page had loaded, which took seconds on a slow link. Now the entry is in view
  at first paint, once the sidebar markup has arrived. In-session navigation
  still restores the position Starlight saved.
- **The header search starts where the column starts (#216).** Before, it sat
  24px before the column on a rail page and 168px off with the rail collapsed.
  Now it lines up with the column on pages with and without a rail, with the
  frame capped or not. A site title wider than the space before the column
  keeps the search after the title, as stock Starlight does.
- **The column no longer runs under the collapsed rail toggle (#217).** From
  1152 to 1296px with the rail collapsed, the column ran 7px under the toggle.
  Now, below 84rem (1344px), the pane's end padding with the rail collapsed is
  the toggle's width plus 4px.
- **The Persona card no longer leaves a large blank at wide widths (#206).**
  `--dk-width-passport` now defaults to the metadata band's width, 50rem
  instead of 32rem, and the card is start-aligned with the text below it. The
  card now follows `--dk-width-band`, so a site that sets `--dk-width-band` also
  resizes the card. A site can still set `--dk-width-passport` itself.
- **The OKF export no longer credits a human edit to the scaffold (#226).**
  Before, the export took `generated.by`, `at` and `content_hash` from any
  `generated` stamp, so a page that began as a scaffold and was then rewritten
  was exported as generated by `doc-kitty-scaffold`. Now only an ownership
  stamp (`doc-kitty-gherkin/<version>` or `doc-kitty-glossary/<version>`)
  supplies them. For any other stamp, `by` is the first author, who leaves
  `authors`, else `process:dockitty-export`, and `at` is `updated`, else that
  stamp's `at`. RSS still dates an item from `updated`, else `generated.at`,
  and the agent API is unchanged. See the
  [ADR-0059 note](docs/adr/0059-content-graph-and-okf-alignment.md#per-output-dates-and-the-date-shape-rule-226-227).

### Documentation

- **The site's changelog shows every release, from CHANGELOG.md (#192).**
  Before, the example site's changelog was a hand-written page that stopped at
  v0.1.0. Now `/changelog/releases/` renders the repository's `CHANGELOG.md` at
  build time, so there is no copy to keep in sync, and `pnpm assert:changelog`
  fails when a `## [x.y.z]` release is missing from the built page.
- **Install 0.4.0 from the site's new install guide (#193).** Before, the site
  had no install guide and Getting started showed repository-internal commands.
  Now `/guides/install/` covers Node `>=22.22.0`, the astro 7, Starlight 0.42
  and `@astrojs/markdown-remark` 7 peers, the GitHub Packages `.npmrc` setup
  and the first build, and links the 0.3 to 0.4 migration guide; Getting
  started points consumers there. A test keeps the guide's Node floor, peer
  ranges, package name and wiring equal to `src/package.json` and the
  consumption-test fixture.
- **ADR-0061 and ADR-0062 record the decisions.** The consumer setup guide, the
  authoring guide, the Gherkin architecture page and the theming page cover the
  new options, the tag, the layout and the notice.

### Known limitations

- Every build logs `The collection "i18n" does not exist or is empty` and one
  `Could not render /presentations/<deck> from route /[...slug]` warning per
  deck page (#144, spike B17). Both are harmless: Starlight 0.42 looks up an
  optional `i18n` collection that a site without translation files does not
  have, and Starlight's catch-all route yields to the higher-priority
  `/presentations/[...slug]` deck route, which is the intended page. Defining
  an empty `i18n` collection only replaces the warning with another, and
  keeping deck pages out of Starlight's route needs a change to how decks are
  collected, so both are left for a later release.
- With a frame cap between 72rem and 84rem on a wider viewport, the column can
  still run under the collapsed rail toggle (#220). The 120rem default is not
  affected.
- Above the 120rem cap, the sidebar's tint starts at the frame edge while the
  header bar spans the viewport (#224, open design decision).
- On a slow first paint, Starlight's rail can be drawn next to the left sidebar
  and then jump into place (#223). The layout-shift check counts such
  partial-paint shifts and can flake under parallel load (#222); it runs in the
  `light` project only until it is redesigned.

## [0.3.0] — 2026-10-14

This release lets you write Gherkin scenarios in any page, shows their test
results from your Cucumber report, rewrites relative
Markdown links to working routes, widens the reading column to 60rem and makes
sidebars stop repeating their own labels. You now set index names in one place,
on `defineDocKittyIntegrations`, and the DocKitty commands read them from your
site config. Several silent problems now stop the build with a message that
names the file: two files at one address, a misspelt theme slot, empty Gherkin
sources. **Upgrading from 0.2.0: read the Breaking section first.**

### 💥 Breaking

- **Remove `--index-basename` from your CI scripts: the DocKitty commands now
  read index names from `astro.config.*` (#136).** Before, each command took its
  own index names, and `dockitty-check-links` accepted both `README` and `index`
  while the build used only `README`. Now `dockitty-check-links`,
  `dockitty-validate-frontmatter`, `dockitty-check-redirect-coverage`,
  `dockitty-generate-feature-pages`, `dockitty-new-doc` and `dockitty-scaffold`
  read your site config (about one extra second per run) and print the names they
  used. With no config next to the docs folder, they warn and use `README`; pass
  `--astro-config <path>` if your config lives elsewhere. A missing or broken
  config path exits 2. If you keep the flag, it must list the same names as the
  config (order and letter case aside), or the command exits 2.
- **Move `indexBasename` from `docKittyDocsLoader` to `defineDocKittyIntegrations`
  in `astro.config.*` (#136).** Before, you could set index names on the
  integration, the loader and the command line, and they could disagree. Now the
  integration is the only place, and the loader takes the value from it. If the
  loader still sets a different value, the build stops and shows both. Once the
  names are on the integration, delete the loader option. See
  [ADR-0050](docs/adr/0050-route-collisions-and-single-index-setting.md).
- **Keep one file per page address: two files served at the same address now stop
  the build (#135).** Before, a folder with both `README.md` and `index.md` built
  with a warning, and `page.md` next to `page.mdx`, or two names that differ only
  in letter case, went unnoticed. Now the build, `dockitty-check-links --strict`
  (exit 1) and `dockitty-validate-frontmatter` stop and name the files, the
  address and a fix. Drafts count too, and so do case-only differences, because
  those files overwrite each other on macOS and Windows. Rename or remove all but
  one file in each group.
- **Generated glossary pages take your site's index name, and the build stops in
  three new cases (#129).** Before, the generator always wrote
  `glossary/index.md`. Now it uses `index` when your index names list it, and
  otherwise your first index name: on a site without `index`,
  `glossary/index.md` becomes `glossary/README.md`, and likewise for each context
  folder. If you commit generated pages, commit the rename. The build now stops,
  names the path and writes nothing when a file you wrote or a symbolic link sits
  where a generated page goes, when `glossary/` or a context folder is a symbolic
  link, and when an index name is not a plain file name (one path segment, no
  leading `.`, no surrounding spaces), is empty, or is `log`.
- **On a site that sets `gherkin: { sources }`, ```` ```gherkin ```` fences and
  `::gherkin{…}` lines change meaning (#120).** Before, fences rendered as code
  blocks and a `::gherkin{…}` line printed as text. Now fences render as
  structured scenarios, and `::gherkin{…}` includes a `.feature` file from the
  folders in `includeRoots` (default: `sources`); an include whose file is
  outside them, missing or not a `.feature` file fails the build. Add `raw` to a
  fence (```` ```gherkin raw ````) to keep it as code, or set `fences: false` to
  keep every authored page as it was. An unknown key in the `gherkin` option is
  now a config error instead of being ignored. Sites without the `gherkin` option
  are unaffected.
- **Regenerate your committed feature pages once (#120).** Generated feature
  pages now show quoted step arguments as code (see Changed), so a regenerated
  page differs from the committed one. Run `dockitty-generate-feature-pages`
  once, or the `--check` gate reports the drift.
- **The build stops when no source yields a Gherkin feature and generated pages
  exist (#122).** Before, a source folder that was not checked out, such as an
  uninitialised git submodule, made the build warn and delete every generated
  page. Now the build stops before writing anything and removes nothing. When you
  do want the pages removed, set `gherkin.allowEmpty: true`, or pass
  `--allow-empty` to `dockitty-generate-feature-pages`, for that one build.
  `--check` is unchanged.
- **Move pages you want published out of `_meta/` (#138).** Before, Markdown at
  any depth under a `_meta/` folder, and files named `_meta.md` or `_meta.mdx`,
  were built and linked like any page. Now they are not published, and
  `dockitty-check-links --strict` skips them. The YAML registry files in `_meta/`
  still load, and `dockitty-validate-frontmatter` still checks the Markdown there.
- **`dockitty-new-doc --section` and `dockitty-scaffold` create your first index
  name (#136).** Before, a site with index names `['index', 'README']` could get
  a `README.md`. Now it gets `index.md`. An `--index-basename` value that is not
  one of your index names exits 2.
- **A theme slot name outside the `dk:` set stops the build (#114).** Before, a
  misspelt slot such as `dk:site-heading` in a plain-JavaScript config was
  accepted, and the stock component rendered without a message. Now the config
  fails to load with an error that names the slot and lists the valid names.
  Correct the name. A theme typed as `DocKittyTheme` in TypeScript already caught
  this. See [ADR-0052](docs/adr/0052-runtime-slot-name-validation.md).
- **`docKittyDocsLoader` rejects a custom `pattern` (#133).** Before, a narrowed
  `pattern` changed which pages were built but not which pages relative links
  could point to, so a `.md` link could be rewritten to a page that was never
  built. Now the loader throws when `pattern` is anything but the default. Leave
  `pattern` unset; to keep a file out of the site, move it out of the docs folder
  or name it `log.md`.
- **Rename any Gherkin file called `index.feature` (#137).** Before, it was
  accepted unless your index names included `index`, and its generated page then
  collided with the folder's landing page. Now the build stops on it whatever
  your index names are.

### Changed

- **The reading column is wider, and all body content uses it (#154).** The
  default `--dk-width-content` goes from `45rem` (720px) to `60rem` (960px), so
  prose, tables, diagrams, code blocks and components share one wider column
  instead of a narrow strip on large screens. The column still stays clear of the
  "On this page" rail and respects `--dk-width-frame`; phones and tablets look as
  before. Prose lines grow from about 92–101 to 123–135 characters. To keep the
  old width, set `:root { --dk-width-content: 45rem; }`. See
  [Theming and chrome](docs/architecture/theming.md#reading-width) and
  [ADR-0053](docs/adr/0053-reading-width.md).
- **Sidebars no longer repeat their own labels, on every site with
  autogenerated groups (#112).** Before, a folder whose only page was its index
  showed as a group holding the same name (glossary contexts read `hr > hr`), and
  a section's index repeated its heading ("Guides > Guides"). Now a nested
  one-page folder shows as that one link, in the folder's place, and a section
  index whose label repeats its heading reads "Overview", unless another page in
  the group already has that label. Top-level sections stay groups, and previous
  and next links keep the page title. "Overview" is English only for now (#161
  tracks translating it).
- **Quoted step arguments render as code, on generated pages and in fences and
  includes alike (#120).** A double-quoted argument such as
  `"spec-kitty init --force"` renders as inline code with its quotes, so the page
  no longer curls the quotes or turns `--` into a dash, and the value copies
  exactly. This applies in data-table and Examples cells too. Text outside quotes
  is still typeset, and a quoted argument is no longer glossary-linked.
- **A broken in-page Gherkin fence or include fails the build (#120).** Before,
  the page built empty. Now a Gherkin syntax error, or an include whose file,
  scenario or tag is not found, stops `astro build` with one
  `[dk-gherkin] <page>:<line>` error listing every broken page, and keeps failing
  until you fix it.
- **A Gherkin folder whose features are all drafts gets a draft hub (#124).**
  Before, it got no hub, so with drafts built (the default) the sidebar asked for
  an index page you could not add. Now the generator writes a hub marked
  `doc_status: draft` with no list, built only when drafts are and linked from no
  published hub. The generated files do not depend on `DK_PUBLISH_DRAFTS`, so
  `--check` agrees in both modes. Such a folder gets one new generated file: run
  the generator once, or `--check` reports it as `added`.
- **A mis-cased `@wip` or `@deprecated` tag warns (#123).** Before, a tag such as
  `@WIP` was published silently as an ordinary page tag. It still is, since the
  status shorthands match exactly as Cucumber tag filters do, but the build now
  asks "did you mean `@wip`?".
- **`dockitty-check-links` checks reference-style link definitions and names a
  bad option (#131).** Before, a dangling `[label]: target` line passed, and an
  unknown option was read as a docs folder that could not be opened. Now the
  definition is reported like an inline link, and an unknown option or the
  `--name=value` form stops the command before scanning, names the option and
  exits 2. The failure summary reads "N link problem(s) in M file(s); F file(s)
  scanned, C reference(s) checked."

### Added

- **Gherkin in any page (#120).** Set `gherkin: true` and a ```` ```gherkin ````
  fence on any docs page renders as a structured scenario: the feature and
  scenarios as headings in the page outline, steps as a list with the keyword in
  bold, data tables and Examples as tables, doc strings as code blocks, and `#`
  comments hidden. A fence may hold a whole feature, scenarios without a
  `Feature:` line, or bare steps. Inside a list, quote or aside the headings stay
  out of "On this page". Slide decks keep fences as code, and generated feature
  pages are left as they are. See
  [ADR-0051](docs/adr/0051-gherkin-in-any-page.md).
- **Include a `.feature` file from your repository with `::gherkin{src="…"}`
  (#120).** Include the whole file, one scenario with `scenario="<exact name>"`,
  or the scenarios and Examples rows that carry any of `tags="@a @b"` (inherited
  tags count). Each include ends in a source line naming the file, linked with
  `sourceUrlPrefix`. Includes need `gherkin.includeRoots` (or `sources`) and read
  only regular files of at most 1 MiB inside those folders. A page that includes
  a file is re-rendered when the file changes, in a build and in the dev server.
- **New `gherkin` option forms (#120).** `gherkin: true` turns on fences only,
  with no generated pages. The object form gains `fences` (default `true`) and
  `includeRoots`, and `sources` becomes optional: it is what turns on generated
  pages and the `behaviour` section.
- **The agent page payload expands includes (#120).** `/api/pages/<slug>.json`
  has each include as Markdown in place of the directive, and lists them under
  `includes: [{ src, scenario?, tags? }]`.
- **Show each scenario's last test result next to it (#162).** Before, feature
  pages showed what a scenario says but not whether it passed. Now set
  `gherkin.results` to the Cucumber Messages or JSON report your CI writes, and
  every scenario from a `.feature` file, on generated pages and in `::gherkin`
  includes, shows its result after its heading: Passed, Failed, Ambiguous,
  Undefined, Pending, Skipped, Not run or Passed on retry. Outline rows get a
  `Result` column, and each feature a line with the run date and commit. A report
  made from another version of a file shows nothing for it. Produce the report in
  CI rather than committing it; only statuses are published. A missing report
  warns, an unreadable one fails the build. `/api/scenarios.json` carries the
  results too. See [ADR-0055](docs/adr/0055-gherkin-scenario-results.md).
- **Relative Markdown links between pages work on the built site (#131).**
  Before, `[setup](./setup.md)` linked to a `.md` path that 404s on the live
  site, so authors wrote root-absolute links that break on GitHub. Now a relative
  `.md` or `.mdx` link to a published page becomes that page's address, with your
  `base` applied, and the same link still works on GitHub. A link that does not
  resolve is left as written and reported by `dockitty-assert-no-broken-links`.
  Raw HTML anchors are not rewritten. After renaming a page, restart the dev
  server. See [ADR-0047](docs/adr/0047-relative-markdown-links.md).
- **`dockitty-check-links --strict` checks links the way the build sees them
  (#131).** Without `--strict`, the check reads files as GitHub does, as in
  0.2.0. With it, a relative `.md` link passes only when the build would turn it
  into a link to a published page. It also reports links to files that are not
  pages (such as `log.md`) or lie outside the docs folder, paths that leave the
  docs folder and come back, malformed `%` escapes, folder links with no index
  page, bare relative links with no extension and, with
  `DK_PUBLISH_DRAFTS=off`, links to drafts. A site built with the toolkit should
  pass `--strict`; without it, the command prints one note suggesting it.
  `--help` lists the options.
- **`gherkin.titles` sets Gherkin hub titles (#125).** It maps a folder, relative
  to its source, to the title of its hub, for names a folder can't spell:
  `titles: { hr: 'HR' }` turns the "Hr" hub and sidebar group into "HR". A key
  that matches no folder warns; malformed keys or titles, or `titles` without
  `sources`, fail the build. `dockitty-generate-feature-pages` takes the same
  setting as a repeatable `--titles <dir>=<title>`.
- **`gherkin.allowEmpty` and `--allow-empty` (#122).** They let the build, and
  `dockitty-generate-feature-pages`, remove the generated pages when no source
  yields a feature. Off by default. See the Breaking entry above and
  [ADR-0048](docs/adr/0048-generated-page-names-and-empty-sources.md).
- **The consumer guide explains the `diagrams` option (#153).** Before, the guide
  did not mention it, and `diagrams: false` could be read as "draw diagrams in
  the browser"; it means the blocks are shown as code. A new section covers
  turning diagrams on, the build and browser render modes, pinning one with
  `DK_DIAGRAM_BUILD_RENDER` (use `client` in CI without Chromium), and the
  self-hosted server PlantUML needs. No behaviour changes. See
  [Optional: Diagrams](docs/guides/consumer-setup.md#optional-diagrams).
- **`--help` on `dockitty-generate-feature-pages`.** It prints the flags and
  exits with status 0.

### Fixed

- **`/api/scenarios.json` now exists whenever Gherkin pages are generated
  (#126).** Before, `llms.txt` pointed agents at `/api/scenarios.json` as soon as
  a generated feature page was published, but the address served a 404 unless
  the site had added `src/pages/api/scenarios.json.ts`. Now the `gherkin`
  integration adds it whenever `gherkin.sources` is set, with your `sourceRoot`
  and `sourceUrlPrefix`, under your `base`. You add nothing; a route file you
  already have is kept. A site that removes the `gherkin` option but keeps its
  generated pages must mount `scenarioIndexRoute()` itself. See
  [ADR-0054](docs/adr/0054-gherkin-draft-hubs-titles-and-scenario-route.md).
- **Folder index pages are linked at the address the site serves (#134).**
  Before, feeds, `llms.txt`, the agent API, related links, the Hub, the scenario
  index and the on-this-page block listed `guide/index.md` as `/guide/index/`,
  and the root page as `/index/`, addresses the site does not serve. Now they use
  `/guide/` and `/`. If you read the agent API, the `route` field changes for
  those pages.
- **Generated glossary pages work on a site whose only index name is `README`
  (#129).** Before, the hub was served at `/glossary/`, but the toolkit's own
  links pointed at `/glossary/index/`, the Hub layout found no children and the
  sidebar did not treat it as the folder's index. The rename in the Breaking
  entry fixes all three. Sites that list `index` keep their output.
- **Old generated glossary pages are removed on upgrade, when they are the
  generator's own output (#129).** An old hub or context page is deleted only if
  it is identical to the page the generator just wrote. A default-settings site
  whose 0.2.0 build left `glossary/index.md` pages gets them removed silently
  when the glossary source is unchanged. If the source changed, or a page has the
  generator's markers but different content, the old page is kept and the build
  warns: delete it.
- **The sidebar uses a folder's `index.md` to label its group (#138).** Before,
  on a site whose only index name is `README`, the site served `index.md` at the
  folder address, but the sidebar did not use it as the group's label. Now it
  does.
- **`dockitty-check-links --strict` checks only files the build publishes
  (#138).** Before, it also read `log.md`, files in dot-folders and files under
  `_meta`. Now it skips them.
- **A glossary term inside a reference-style link no longer gets a second link
  (#139).** Before, the term in `[the term][ref]`, or in a `[ref]: …`
  definition, could become a link inside the link. Now the glossary leaves both
  alone.
- **The sitemap entry for the site root has one form on a site with a base
  path.** Before, it was written with or without a trailing slash depending on
  the order pages were built in, so two builds of the same tree could differ. Now
  it is always written without the trailing slash.
- **The example's rhetoric section lists its pages in reading order (#112).**
  Introduction, Preamble, then About and license.
- **Repository workflows report clearly instead of failing (#117).** The
  accessibility-baseline workflow no longer fails after pushing regenerated
  baselines: it links the pull request in the run summary, and its
  `target_branch` defaults to `main`. A failed Chromium download no longer fails
  the example build on its own: the browser is cached and the download retried.
  A deploy run now states which commit it published, or that nothing changed.

### Known limitations

- Step text in a fence or an include is not glossary-linked (#113).
- A ```` ```gherkin ```` fence that holds only prose, a table or `Examples:` stops
  the build (mark it `raw`); one that holds only comments stays a code block.
  Steps under a `Feature:` line with no `Scenario:` render as its description,
  with a warning.
- `tags` is an any-of list, not a tag expression: `and`, `or`, `not` and
  parentheses are refused.
- Includes in `.mdx` pages are not expanded in the agent payload.
- Re-rendering pages when an included file changes relies on Astro 5 loader
  internals and is to be re-checked for Astro 7 (#119).

## [0.2.0] — 2026-10-13

**Read this before upgrading: set `DK_PUBLISH_DRAFTS=off` in the build that
deploys your live site.** This release adds that setting. Its default is `on`:
draft pages are built and listed, as in 0.1.1, and are now also marked `noindex`
and left out of site search. A page is a draft when its frontmatter says
`doc_status: draft` **or has no `doc_status` at all**. A deployment that does
not set `off` publishes its drafts as `noindex` pages:

```sh
DK_PUBLISH_DRAFTS=off astro build
```

Before you set `off`, give every live page a status other than `draft`, such as
`doc_status: active`. A page with no `doc_status` counts as a draft, so `off`
would leave it out of the build.

The version is `0.2.0` because the layout, sidebar and redirect-gate changes
below are breaking, and under `0.x` the minor number marks a breaking release.

### 💥 Breaking

Each item is described in full under Changed.

- **Pages with `doc_status: draft` or no `doc_status` are now `noindex` and left
  out of site search.** Give every live page a non-draft status such as
  `doc_status: active` to keep it indexed. With `DK_PUBLISH_DRAFTS=off` those
  pages are not built at all.
- **A theme that sets `dk:site-header` now replaces the stock header.** The slot
  name was already valid in 0.1.1 but did nothing. Now the theme's component
  replaces the header, including search and the theme select, so it has to
  supply them.
- **The redirect-coverage gate has new flags and a new failure.** With drafts
  off it needs `--docs` and `--declared-redirects` to accept an old URL that
  leads to a draft, and it fails on any redirect stub that leads to a missing
  page.
- **Sidebar group labels and order change.** Groups take their index page's
  title and `sidebar.order`.
- **A page with no `h2` or `h3` loses its "On this page" rail.**
- **The page frame is full width by default.** Set `--dk-width-frame` for a
  capped frame.
- **The reading column is narrower between 1152px and 1344px viewports**: 528px
  at 1152px (was 600px) and 656px at 1280px (was 664px).

### Changed

- **Draft pages and pages with no `doc_status` are marked `noindex` and left
  out of site search.** They are still built and listed in the sidebar, as in
  0.1.1. What is new: each carries `<meta name="robots" content="noindex">` and
  has no record in the search index. A site that never set `doc_status` builds
  the same pages as before, and every one of them except the root page is now
  `noindex` and unsearchable. Give a page a status other than `draft` (for
  example `doc_status: active`) to make it indexable and searchable again. The
  sitemap, feeds, `llms.txt` and the agent index never listed drafts and still
  do not. The site's root page is never a draft and never `noindex`.

  The marker follows the page's status, not the setting described under Added:
  a draft is `noindex` whenever it is rendered, also on a site that does not
  load its docs through `docKittyDocsLoader`.
- **This project's example site publishes its Plans section and the footnotes
  showcase.** `/plans/`, the two mission pages and
  `/guides/markua-footnotes-showcase/` were drafts and are now
  `doc_status: active`; `/plans/missions/` is a new
  index page. All five are in the sitemap, the feed, `llms.txt`, the agent index
  and site search (67 published pages, was 56: those five and the six generated
  behaviour pages). The
  published site is built with `DK_PUBLISH_DRAFTS=off`. That build leaves out
  the five remaining drafts (`/adr/template/`,
  `/behaviour/shipping/track-consignment/`, `/context/audience/draft-persona/`,
  `/guides/markua-footnotes-malformed/`, `/presentations/draft-preview/`), and every baselined old URL resolves on it,
  `/plans/features/mission-alpha/` and `/plans/features/mission-beta/` included.
- **The page frame is full width by default.** The frame (sidebar, reading
  pane and "On this page" rail) spans the viewport. Before, it was meant to be
  capped at 90rem on wide screens. To get a capped, centred frame, set
  `--dk-width-frame` (see Added). Decision and measurements:
  [ADR-0045](docs/adr/0045-frame-width-token.md).
- **The "On this page" rail has a fixed width**, equal to the sidebar width
  (18rem by default), at every viewport from 72rem. The reading pane takes the
  rest of the frame; its column is at most 720px. Between 72rem and 84rem
  (1152-1344px) the reading column is narrower than before: 528px at 1152px (was
  600px) and 656px at 1280px (was 664px). From 1600px it is 720px (was 552px).
- **Rail links meet the 24px target size**, so a long outline is taller than
  before. A page that set `tableOfContents: false` to pass a target-size check
  can show its outline again.
- **The rail's collapse toggle moved.** Expanded, it is centred on the rail's
  inner edge; collapsed, it sits at the frame's end edge. In keyboard order it
  now comes directly before the outline links (before, it was reached after the
  page footer), and it names the region it controls
  (`aria-controls="dk-toc-panel"`). A reader's stored collapse preference is
  kept.
- **Sidebar groups are labelled and ordered from their index pages.** A nested
  folder's group shows its index page's title (or `sidebar.label`) instead of
  the folder name, sibling groups follow the index pages' `sidebar.order` and
  then their labels, and each section's index page is the first entry of its
  group. In every group, links come before sub-groups, so `sidebar.order` cannot
  place a page between two groups. Previous/next links follow the new order.
  A folder with no titled index page gets a readable label from its name and a
  `[dk-sidebar]` build notice. A `sidebar` you supply yourself is not touched,
  and your own `starlight.routeMiddleware` runs after the toolkit's. See
  [Authoring](docs/guides/authoring.md#how-your-pages-appear-in-the-sidebar).
- **The current page's sidebar entry is scrolled into view** when a page loads.
- **A page with no `h2` or `h3` heading has no "On this page" rail.** Its
  outline would hold one link, so the rail and its toggle are left out and the
  text uses the width (27 pages on the example site's default build, 26 with
  `DK_PUBLISH_DRAFTS=off`; three of each are the generated behaviour hubs).
- **Desktop "On this page" links get a 24px minimum target** (WCAG 2.5.8, axe
  `target-size`) — `toc-rail.css` now gives every desktop TOC link
  `min-height: 24px` (flex-centred). Starlight's own links were about 23px tall,
  which a densely nested TOC (a generated feature page's Rule → Scenario entries)
  fails. This applies to **every** site with a TOC, whether or not it uses the
  `gherkin` option, so visual baselines of pages with a TOC shift slightly;
  regenerate them with the "Update a11y baselines" workflow
  (`update-a11y-baselines.yml`).
- **The redirect-coverage gate reads the draft setting.** With drafts off, pass
  `dockitty-check-redirect-coverage` the flags `--docs <docs-dir>` and
  `--declared-redirects <map-file>` so it can report an old URL that leads to a
  draft as unpublished instead of failing it; without them the failure message
  names the missing flag. It now also fails on any redirect stub in the output
  that leads to a missing page.
- **The gates resolve the draft setting the way the build does.**
  `dockitty-check-redirect-coverage` and `dockitty-check-links` read
  `DK_PUBLISH_DRAFTS` from the process environment, then from the site's env
  files, then fall back to `on`, and print one line with the value, its source,
  the site directory and the mode. `--site-root <dir>` names the site (default:
  the nearest directory with an Astro config above the checked directory, else
  the working directory) and `--mode <mode>` the env-file mode (default
  `production`).

### Added

- **`--dk-width-frame`** — a token that caps the page frame, for example
  `:root { --dk-width-frame: 90rem; }`. Default `100%`; a length or a
  percentage. A capped frame is centred, and the sidebar, the header content and
  the rail sit at its edges. It is a registered property, so an invalid value
  behaves as `100%`. Set it on `:root`. On a very wide screen the default leaves
  the sidebar and the rail far apart, so such a site may want a cap. See
  [Cap the page width](docs/guides/consumer-setup.md#cap-the-page-width).
- **`DK_PUBLISH_DRAFTS`** — `on` or `off` (default `on`), read from the process
  environment and then from the site's env files (`.env`, `.env.local`,
  `.env.<mode>`, `.env.<mode>.local`; later wins; mode is `development` for
  `astro dev` and `production` otherwise). Any other value stops the build with
  a message naming the setting and the accepted values. **Set `off` in the build
  that deploys your live site**, in the deploy job's environment or in a
  committed `.env.production`.

  With `off`, a draft page is not written, is not in any sidebar or the search
  index, and returns 404. If a redirect in your `redirects` config ends at a
  draft page, its stub is removed at the end of the build, the old URL returns
  404 until the page is published, and the build warns once, naming each one.
  With `on`, drafts are built, listed and marked `noindex`; the build log says
  so, and when nothing set the value it adds how to turn drafts off. Filtering
  happens in `docKittyDocsLoader`; a site that loads its `docs` collection
  another way builds its drafts with `off` too and gets a warning at the end of
  the build. See [Draft publication](docs/guides/draft-publication.md).
- **A theme can replace the site header** through the `dk:site-header` slot. The
  component renders once inside Starlight's `<header class="header">`, in place
  of the stock header. Starlight keeps the skip link and the mobile menu toggle;
  the theme supplies the site title, search, social icons, theme select and
  language select it still wants. A theme that sets no such slot gets the stock
  header, with unchanged markup. See [Theme header](docs/guides/theme-header.md)
  and [ADR-0044](docs/adr/0044-header-carrier.md), which makes `Header` the
  fifth toolkit-owned carrier.
- **`@spec-kitty/doc-toolkit/route-middleware`** — the package export the
  integration registers as Starlight route middleware. You do not import it
  yourself. The `./config` export also gains `routeShapingIntegration`,
  `draftPublicationIntegration`, `routeShapingSource`, `ROUTE_MIDDLEWARE`,
  `ROUTE_SHAPING_MODULE_ID` and `RouteShapingOptions`, `./schema` gains
  `applyDraftPolicy`, and the package root gains `isDraftEntry`. These are
  internal seams the toolkit's own tests use. They are not supported API and
  may change without notice.
- **Gherkin `.feature` files can be published as documentation**
  ([ADR-0046](docs/adr/0046-gherkin-feature-pages.md)). A new opt-in `gherkin` option on
  `defineDocKittyIntegrations` (`{ sources, section?, sourceRoot?, sourceUrlPrefix? }`) parses every
  `.feature` under `sources` once with `@cucumber/gherkin` and generates one
  `kind: Specification` page per feature, plus a hub per directory holding a
  published (non-draft) feature, into
  `<docsDir>/<section>/` (default `behaviour`) when the build starts. The pages
  are ordinary collection files, so the sidebar, sitemap, RSS, `llms.txt`, the
  agent API and glossary auto-linking pick them up. Feature-level
  `@dk:<key>=<value>` tags map to frontmatter (`glossary_context`, `doc_status`,
  `audience`, `related` missions and ADRs, `updated`, `glossary_autolink`,
  `agent.priority`); `@wip`/`@deprecated` set the status and other tags pass
  through to `tags`. Output is deterministic (`generated.at` is a source content
  hash), only changed files are rewritten, and stale generated pages are pruned.
  These stop the build: an authored file in the generated section (a symlink
  counts, and so does a symlinked section folder); two features that would
  produce the same page; a feature whose file name produces `log` or an index
  name such as `README`; a syntax error or a missing source directory; and, for
  the scenario index below, a page whose `.feature` source is missing or has
  changed since generation. An index basename with a path separator or a leading
  dot is refused. A draft feature (`@wip`, `@dk:status=draft`) still gets its
  page but is never listed in a hub, and a directory holding only drafts gets no
  hub at all. A `@dk:status` the generator cannot use (a typo in the case, no
  value, or two tags that disagree) makes the page a draft and warns, so a page
  you meant to hide does not go live. The example site lists its feature pages in
  its RSS feed; a generated page has no date unless the feature carries
  `@dk:updated=<date>`. With the option
  unset the build output is unchanged apart from the TOC target-size CSS under
  **Changed**. See the
  [consumer setup guide](docs/guides/consumer-setup.md#optional-gherkin-feature-pages).
- **`Specification` is a new `kind` and `type` value.** Any page may use it; the
  generated feature pages do.
- **`dockitty-generate-feature-pages`** — a new package binary (and
  `@spec-kitty/doc-toolkit/scripts/generate-feature-pages.mjs`) that regenerates
  the feature pages without a build, or with `--check` exits 1 listing every
  added, changed, stale or authored path, so CI can fail when committed pages
  drift from their `.feature` sources. Its flags mirror the `gherkin` option.
- **A scenario index for agents** — a new `scenarioIndexRoute` export from
  `@spec-kitty/doc-toolkit/routes`, mounted at `/api/scenarios.json`, lists every
  published, agent-discoverable generated feature page with its rules, scenarios
  (anchors taken from the rendered headings), tags, steps and examples tables,
  re-parsed from the `.feature` source. Pass it the same `sourceRoot` and
  `sourceUrlPrefix` as the `gherkin` option. `llmsTxtRoute` adds one
  `Scenario index: <url>` line only when at least one such page exists, so a site
  without published feature pages gets a byte-identical `llms.txt`. Mount the
  route whenever `gherkin` is on, or `llms.txt` links to a page that does not
  exist.
- **`validate-frontmatter` recognises Gherkin feature pages by their
  `generated.by: "doc-kitty/gherkin"` stamp**, wherever they live, and exempts them
  from `type` and, when they carry none, `updated`. The glossary codegen writes no
  stamp, so its pages are still recognised by the existing `glossary/` path rule.
- **New dependencies:** `@cucumber/gherkin` `42.0.1` and `@cucumber/messages`
  `34.2.1`, exact-pinned. They are installed for every consumer, with the preset
  on or off.

### Fixed

- **Dead gutter on wide screens.** At 1600, 1920 and 2560px the frame shrank to
  1056px while the sidebar and header stayed at the viewport edge, leaving a gap
  of 272, 432 and 752px between the sidebar and the content. The gap is 0px at
  all three widths.
- **Reading column that shrank as the window grew.** It was 664px at 1280px and
  552px from 1600px. From 72rem (1152px) up, the reading column does not get
  narrower as the viewport grows (528, 656, 720, 720, 720px at the five measured
  widths).
- **Mis-anchored collapse toggle.** It sat 24px to 616px away from the rail edge
  depending on the viewport, over article text at 1152px and 1280px and inside
  the rail from 1600px. It is on the rail edge at every desktop width, in both
  states, under a capped frame and right-to-left.
- **Raw folder names in the sidebar.** Five authored groups on the example site
  were labelled `audience`, `missions`, `book-one`, `book-two`, `book-three`, the
  books in alphabetical order. They now carry their titles in the declared
  order.
- **`pnpm typecheck` aborted after a test run** (exit 134) because `astro check`
  walked the test builds under `example/dist-*`. Those directories are excluded.
- **The install docs now authenticate correctly under pnpm** — the README and the
  consumer-setup guide told consumers to put
  `//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}` in a project-root `.npmrc`,
  but pnpm does not expand `${ENV_VAR}` in a credential read from a project file,
  so the token was silently ignored and `pnpm add @spec-kitty/doc-toolkit` failed
  with `401 Unauthorized`. The guidance now keeps only the scope→registry mapping
  in the project `.npmrc` and puts the token in the user-level `~/.npmrc` (or
  `pnpm config set`), where pnpm expands it.

### Known limitations

- **Three generated sidebar groups keep a raw id as label.** The groups for
  generated glossary contexts (`hr`, `rhetoric`, `shipping` on the example site)
  are still labelled with the context id, because their index pages are
  generated with the id as title. Five of the eight raw labels are fixed; these
  three need a follow-up.
- **Each section's index page repeats the group's label as its first entry.**
  The group and its first link carry the same text.
- **The sidebar can jump on a slowly loading page.** The script that scrolls the
  current entry into view runs on `DOMContentLoaded`. On a page that streams in
  slowly the sidebar can paint at the top first and then move.
- **Slot names are checked by TypeScript only.** A misspelt slot name in a
  plain-JavaScript theme is ignored without a message. This was already true of
  every slot.
- **A `Header` passed through Starlight's `components` option is discarded**, as
  overrides of the other carriers always were. Use the `dk:site-header` slot.
- **Re-centring the collapsed layout on a page with a rail and no sidebar is
  verified by simulation only.** No page shape in Starlight 0.32 produces that
  combination.
- **Redirect withholding matches exact route strings.** With
  `DK_PUBLISH_DRAFTS=off`, a redirect whose target is written as `/Draft/` or
  `/draft/index.html`, or whose key is dynamic, is not withheld. The
  redirect-coverage gate's dead-stub check catches the stub that results.
- **A hand-written `sidebar` item whose `slug:` points at a draft** builds with
  drafts on and fails the build with `DK_PUBLISH_DRAFTS=off`. Remove the item,
  or publish the page, before you turn drafts off.
- **A deployment that does not set `DK_PUBLISH_DRAFTS=off` publishes its
  drafts.** They are `noindex`, which asks search engines not to list them; it
  is not access control.
- **The Playwright lane of this repository needs a build with drafts.** That is
  the default; `pnpm build:a11y` states `DK_PUBLISH_DRAFTS=on`, so it gives the
  right build even when your shell sets `off`.

## [0.1.1] — 2026-10-10

**The first published version**, as `@spec-kitty/doc-toolkit` on the
[GitHub Packages](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry)
npm registry (`npm.pkg.github.com`). `0.1.0` was tagged under the previous name
(`@commondocs-kitty/toolkit`) and was never published to any registry, so `0.1.1`
is the first installable release. The rename below is breaking only for anyone who
built from a source checkout; no registry consumer exists under either name.
Installing from GitHub Packages needs a GitHub token with `read:packages` — see
[consumer setup](docs/guides/consumer-setup.md). (The heading date is the
release-prep date; the [releasing runbook](docs/ops/releasing.md) has you update it
to the tag date.)

### 💥 Breaking

- **The project is now DocKitty and the package is `@spec-kitty/doc-toolkit`**
  (`#105`) — the toolkit was renamed from `@commondocs-kitty/toolkit` to
  `@spec-kitty/doc-toolkit`, and the product name from "Common Docs — Kitty
  Variation" to **DocKitty**. Adopters must update their dependency and every
  `@commondocs-kitty/toolkit/*` import to `@spec-kitty/doc-toolkit/*` (the
  subpath exports are otherwise unchanged). The package has not been published to
  any registry, so there are no released consumers to migrate. Publishing under the
  `@spec-kitty` scope refines the zero-Spec-Kitty-coupling invariant (NFR-001):
  the toolkit still carries no Spec Kitty *runtime* coupling, but its own
  self-reference is no longer treated as coupling — see
  [ADR-0043](docs/adr/0043-toolkit-package-scope-and-self-reference.md). The
  agent-API's `generatedFrom` field in `/api/index.json` also changed from
  `common-docs-kitty` to `doc-kitty`; an agent that branched on the old value
  should update (the payload `version` stays `2`, as the shape is unchanged).

### Added

- **GitHub Packages release workflow** — `.github/workflows/release.yml`
  publishes the toolkit to the GitHub Packages npm registry
  (`npm.pkg.github.com`) when a `v<version>` tag is pushed. A read-only `verify`
  job fails closed unless the tag equals `src/package.json` `version`, the tagged
  commit is on `main`, and the CHANGELOG has a section for it. It re-runs
  typecheck, lint, unit tests, and the clean-room consumption test with its
  self-test, then packs the tarball. A separate `publish` job — the only one with
  `packages: write` — installs nothing and publishes that tarball with the run's
  built-in `GITHUB_TOKEN`, so no external publish secret is needed. Prerelease
  versions publish under the `next` dist-tag. A manual dispatch is a dry-run
  rehearsal and never publishes, even on a tag ref. The runbook is
  [`docs/ops/releasing.md`](docs/ops/releasing.md).
- **The docs gates ship as package binaries** — `dockitty-validate-frontmatter`,
  `dockitty-check-links`, `dockitty-assert-no-broken-links`,
  `dockitty-check-redirect-coverage`, `dockitty-validate-catalog`,
  `dockitty-new-doc`, and `dockitty-scaffold`, so an adopter runs
  `pnpm exec dockitty-check-links docs`. The scripts are also exported as
  `@spec-kitty/doc-toolkit/scripts/*`.
- **Attribution for the upstream Common Docs specification** (`#105`) — DocKitty
  is based on the **Common Docs** convention created by **Christopher Skene**. A
  new root `NOTICE` reproduces the upstream MIT notice (spec v1.2, © Christopher
  Skene) and ships inside the package; the README gains an **Accreditation**
  section, and the convention doc credits the Common Docs specification to
  Christopher Skene alongside the DocKitty variation.
- **One `_meta/charter.yaml` now governs a docsite's whole convention** (M7;
  `#100`, closes `#98`, `#99`) — the `type`/`kind` vocabulary, the `doc_status`
  set, the sections/IA registry, and the required-field set used to be spread
  across separate `_meta/*.yaml` files, with a couple of knobs hardcoded in the
  toolkit. A consumer can now author a single optional charter, resolved natively
  by doc-kitty with **no Spec Kitty runtime dependency**, under a documented
  per-axis `default → consumer` precedence. Existing `_meta/*.yaml` files are
  still honored (with a one-shot deprecation notice), so current consumers keep
  working unchanged; a charter-only consumer is now governed end-to-end — the
  frontmatter gate and every build output (`llms.txt`, the agent-API, `rss.xml`,
  the Hub grid, and the sidebar/sitemap) resolve through the charter. `doc_status`
  is extend-only (the canonical statuses stay reserved) and the required-field set
  keeps a non-removable `title` floor; a malformed charter fails closed. See
  [ADR-0042](docs/adr/0042-native-documentation-charter.md) and the consumer
  charter reference + migration guide.

### Changed

- **Package metadata for publishing** — `src/package.json` gains `repository`
  (with `directory: src`, which GitHub Packages uses to link the package to this
  repository), `homepage`, `bugs`, and `keywords`, and `publishConfig` now pins
  the GitHub Packages registry (`registry: https://npm.pkg.github.com`) next to
  `access: public`, so a stray `npm publish` cannot reach the public npm registry.
- **The consumption harness reads the expected version from `src/package.json`**
  instead of hardcoding `0.1.0`, and accepts both the npm ≤ 11 (array) and npm 12
  (object) shapes of `npm pack --json` output.
- **The toolkit's runtime imports are declared dependencies** — `unified`,
  `remark-parse`, `remark-gfm`, `remark-directive`, and `remark-smartypants` are
  imported by shipped code (`lib/config.ts`, `lib/remark/markua-normalise.ts`,
  `lib/glossary/page-processor.ts`) but were only devDependencies or not
  declared at all, so a non-hoisted install (`hoist: false`) failed with
  `MODULE_NOT_FOUND`. They are now `dependencies`, and a new unit test
  (`src/tests/package-runtime-deps.test.ts`) fails when a shipped file imports
  an undeclared package.
- **The consumption test pins the toolkit tarball's integrity at run time** —
  packed tarballs are not byte-identical across machines, so the committed
  fixture lockfile's hash for the local `toolkit.tgz` failed on CI with
  `ERR_PNPM_TARBALL_INTEGRITY`. Before each frozen install, the harness now
  rewrites that one entry to the sha512 of the tarball it just packed and
  restores the file afterwards. Every registry integrity stays frozen.
- **Consumer setup guide** — a new first step covers authenticating to GitHub
  Packages (the `.npmrc` scope mapping and a `read:packages` token), since the
  registry serves no npm package anonymously. The prerequisite is now Node ≥ 22,
  matching the package's `engines` (it said Node ≥ 20), the pinned-release example
  names `0.1.1`, and the install step no longer calls `@astrojs/sitemap` a peer (it
  is a regular dependency of the toolkit). The root `README` gains a matching
  install-from-GitHub-Packages section.

### Fixed

- **The docs gates no longer exit 0 without running when started through a
  symlink** — the scripts ran their CLI only when `import.meta.url` equalled
  `process.argv[1]`. Installed behind pnpm's `node_modules` symlink or a `.bin`
  shim, argv keeps the symlink path, so
  `node node_modules/@spec-kitty/doc-toolkit/scripts/validate-frontmatter.mjs`
  did nothing and reported success. The guard now compares real paths.
- **The on-demand "Update a11y baselines" workflow can regenerate baselines for
  branches whose example includes the PlantUML demonstrator** (`#106`) — its
  `regenerate` job runs inside the pinned Playwright container and builds the
  example in BUILD diagram-render mode, but declared no PlantUML render server, so
  the build-mode PlantUML assertion aborted the job before it reached the
  detect/commit/PR steps. The job now carries `ci.yml`'s `build-example` render
  setup (a `plantuml/plantuml-server:jetty` service reached by its Docker-network
  name `http://plantuml:8080/svg/`, deterministic BUILD render env, a
  wait-for-ready step, and `@beoe` Mermaid render-cache parity).

## [0.1.0] — 2026-09-09

First tagged release (tagged as `@commondocs-kitty/toolkit` / "Common Docs —
Kitty Variation"; the project was renamed to **DocKitty** afterward — see
[0.1.1]). Collects the delivered MVP of the DocKitty toolkit:
point it at a documentation tree that follows the convention
and get a Starlight docsite plus `sitemap.xml`, `rss.xml`, `llms.txt`, and a JSON
agent-API out of the box. See [`docs/plans/roadmap.md`](docs/plans/roadmap.md) for
the feature-by-feature status and the decision records under
[`docs/adr/`](docs/adr/) for the reasoning.

### Added

- **Common Docs rendering** — the README-as-index loader renders a repo-root
  `docs/` tree; `README.md` (or `index.md`) is the section index and carries
  frontmatter.
- **Metadata model + chrome** (M1) — the first-class frontmatter contract
  (`doc_status`, `type`, `kind`, `audience`, `related`, …) that drives navigation,
  feeds, and the agent-API (ADR-0005/0009).
- **Generators** — `rss.xml`, `llms.txt`, generated `sitemap.xml`, and an enriched
  HATEOAS agent-API (`_links`, enriched `related[]`/`audience[]`).
- **Component system + swappable theme** (M2) — per-kind layouts (Default, Hub,
  Persona, Deck) and a pure `default → brand → consumer` token-theme merge
  (ADR-0008/0011/0013).
- **Audience + related + external references** (M3) — audience targeting, rendered
  relationships, and an external-reference catalog.
- **Slide decks** (M6) — static reveal.js decks on an out-of-frame route.
- **Diagrams** (M5 → #13) — client-side Mermaid and build-time static-SVG Mermaid
  (`@beoe`) + PlantUML (self-hosted service), dual-mode and self-contained; theming
  via `--dk-diagram-*` (ADR-0040).
- **Glossary + Contextive** (M4) — multi-context autolinking, hover preview, the
  `:term` directive, and an On-this-page block.
- **Markua syntax support** (subset) — preprocess-to-directive pipeline, callouts,
  and opt-in first-class footnotes (ADR-0030, ADR-0041) — a Markua-clean source for
  a future Leanpub export path.
- **Example corpus** — the ars-rethorica showcase (Introduction, Preamble, Book I
  15 chapters, Book II/III landings, a generated rhetoric glossary, two reader
  personas).
- **Packaging** — published as `@spec-kitty/doc-toolkit` with an `exports` map,
  a `files` allowlist, and `astro`/`@astrojs/starlight` peer dependencies;
  workspace-split from `example/`.

### Adoption enablers (spec-kitty proving ground, #37–#44)

- `index.md` accepted as a section index alongside `README.md` (#37).
- `type`/`kind` optional, `type` derivable from the section registry (#38).
- `durable` added to the `doc_status` enum (#39).
- Overridable `type`/`kind` vocabulary (#40).
- Tolerate `adr/<era>/NNNN-` era-partitioned ADR paths (#41).
- First-class redirect-coverage gate for migrating adopters —
  `check-redirect-coverage.mjs` (#42).
- MIT LICENSE (#43).
- Doc-honesty fixes across the index, `AGENTS.md`, and `README` (#44).

### Known limitations

- Reuse is proven at **N=1** — only the spec-kitty brand theme is instantiated; the
  `consumer` theme layer is a contract, not yet a demonstrated second consumer. A
  dedicated consumption-test workflow is scoped to close this.
- Repository portals (mission-status, QA, ticketing) are design-only.
- Build-time PlantUML rendering requires a PlantUML service (provided in CI); a
  local build without it skips PlantUML figures.

[Unreleased]: https://github.com/spec-kitty/doc-kitty/compare/v0.8.4...HEAD
[0.8.4]: https://github.com/spec-kitty/doc-kitty/compare/v0.8.3...v0.8.4
[0.8.3]: https://github.com/spec-kitty/doc-kitty/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/spec-kitty/doc-kitty/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/spec-kitty/doc-kitty/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/spec-kitty/doc-kitty/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/spec-kitty/doc-kitty/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/spec-kitty/doc-kitty/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/spec-kitty/doc-kitty/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/spec-kitty/doc-kitty/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/spec-kitty/doc-kitty/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/spec-kitty/doc-kitty/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/spec-kitty/doc-kitty/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/spec-kitty/doc-kitty/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/spec-kitty/doc-kitty/releases/tag/v0.1.0
