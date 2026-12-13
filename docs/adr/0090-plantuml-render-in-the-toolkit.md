---
title: "ADR-0090: The toolkit renders PlantUML itself, without astro-plantuml"
description: The toolkit's own remark plugin requests each PlantUML diagram from the self-hosted server, and the astro-plantuml dependency is removed with its glob and axios trees.
doc_status: active
updated: 2026-12-13T00:00:00Z
type: ADR
kind: ADR
authors:
  - process:claude-code
related:
  - adr/0040-build-time-diagram-render-dual-mode
  - architecture/diagrams
  - guides/consumer-setup
---

# ADR-0090: The toolkit renders PlantUML itself, without astro-plantuml

## Status

Proposed (2026-12-13). It amends decision 2 of
[ADR-0040](./0040-build-time-diagram-render-dual-mode.md) for PlantUML only. The
Mermaid half of that decision is unchanged.

## Context

ADR-0040 renders a ```plantuml fence at build time through `astro-plantuml`,
exact-pinned at 1.0.0. The toolkit used one function of that package: its remark
plugin, which encodes the diagram source, requests the SVG from the PlantUML
server and replaces the fence with raw HTML.

The package brought more than that into every consumer's install:

- `glob` `^10.3.0`, used only by its command-line generator, which the toolkit
  never runs. It resolved to `glob` 10.5.0 and `minimatch` 9.0.9. Four advisories
  are open against those versions (`GHSA-3g3m-2fjr-6pw4`, `GHSA-c6wh-w8c3-cv3g`,
  `GHSA-c859-jr93-m5j4`, `GHSA-g3hv-75wg-m249`). They are fixed in `glob` 13 and
  14 and in `minimatch` 11, which the `^10.3.0` range does not allow.
- `axios`, for one GET request per diagram.

The latest release, 1.0.1, keeps the same `glob` range. A consumer's audit, such
as the one on the spec-kitty docs site, reported the four advisories with no
upgrade available to it.

## Decision

1. **The toolkit renders PlantUML with its own remark plugin**,
   `createPlantumlRender` in `src/lib/remark/plantuml-render.ts`. It encodes the
   source with the encoder the remote-include check already has, requests
   `<serverUrl><encoded>` with Node's `fetch`, and replaces the fence with one
   raw HTML node.
2. **`astro-plantuml` is removed** from the toolkit's dependencies and from the
   pinned-dependency gate. PlantUML has no render dependency left. The PlantUML
   server stays pinned by digest in the workflows.
3. **The emitted HTML is the same.** A rendered diagram is still
   `<figure class="plantuml-diagram">` around the server's SVG, and a failed one
   is still `<div class="plantuml-error">`. `diagramFigure` reads both as before:
   it re-wraps the figure and fails the build on the error block. The document
   sent to the server is the same too (`@startuml`/`@enduml` added when missing),
   so the server returns the same SVG.
4. **A failed render says why.** A non-2xx answer is reported with its status and
   the server's `x-plantuml-diagram-error` header, and a failed connection with
   its cause.

5. **A redirect is refused.** The request fails when the server answers with a
   redirect, so the diagram source goes to the configured server only.
   `astro-plantuml` followed redirects, which let a server or a proxy in front of
   it pass the source to a host the self-hosted check never saw.

Everything else in ADR-0040 holds: build mode only, a self-hosted server and
never `plantuml.com`, the sentinel theme rewrite and the accessible figure.

## Consequences

### Positive

- The four `glob` and `minimatch` advisories no longer reach a consumer through
  the toolkit.
- `axios` and its dependencies leave the install as well. The toolkit's lockfile
  lost 24 packages.
- A build that fails on a diagram names the server's reason, for example
  `HTTP 400 (Cannot open URL)` for an `!include` the sandbox refused.

### Negative

- The toolkit owns about 150 lines that a dependency used to provide.
- Node's `fetch` does not read `HTTP_PROXY`/`HTTPS_PROXY`; `axios` did. A build
  that reaches its PlantUML server through such a proxy must set
  `NODE_USE_ENV_PROXY=1`. A server on localhost or a service container, which
  the [consumer guide](../guides/consumer-setup.md#plantuml) describes, is not
  affected.

- A PlantUML server that is reached through a redirect, for example from
  `http://` to `https://`, now fails the build. Set `DK_PLANTUML_SERVER_URL` to
  the address the redirect leads to.

### Risks

- A difference from `astro-plantuml` would change the rendered pages. The request
  URL and the emitted HTML were compared with `astro-plantuml` 1.0.0 against the
  same fake server before it was removed, and were identical apart from the
  error message. `plantuml-render.test.ts` pins both, and CI renders the example
  site on the real server.

## Alternatives considered

### Upgrade astro-plantuml

1.0.1 is the latest release and still requires `glob` `^10.3.0`.

### Override glob in the workspace

A `pnpm` override applies to this repository's lockfile only. A consumer resolves
the toolkit's dependencies in its own lockfile and would still install
`glob` 10. It would also run `astro-plantuml`'s generator on a `glob` major it
was not written for.

### Wait for an upstream release

The advisories would stay open in every consumer's audit for an unknown time, for
code the toolkit does not run.

## References

- [ADR-0040](./0040-build-time-diagram-render-dual-mode.md)
- [Diagrams architecture](../architecture/diagrams.md)
