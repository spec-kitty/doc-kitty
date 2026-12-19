---
title: Diagrams
description: "How the diagrams surface fits together: the metadata transform, the single client render owner and its token map, the opt-in seam, and the two shells."
doc_status: active
updated: 2026-12-13T00:00:00Z
type: Architecture
kind: Explanation
authors:
  - human:stijn
tags: [diagrams, mermaid, plantuml, build-time, accessibility, theming]
related:
  - adr/0023-diagram-render-and-metadata-seam
  - adr/0024-diagram-token-promotion-and-brand-wiring
  - adr/0040-build-time-diagram-render-dual-mode
  - adr/0090-plantuml-render-in-the-toolkit
  - architecture/theming
  - architecture/slide-decks
  - plans/features/diagrams
---

# Diagrams

A diagram is authored as a `` ```mermaid `` fence with an optional leading
`%% key: value` metadata block. The toolkit turns that source into an accessible,
themed figure and renders it in the browser. This page maps the surface — what
the parts are and how they fit. The decisions behind it are
[ADR-0023](../adr/0023-diagram-render-and-metadata-seam.md) (render ownership and
the metadata seam) and
[ADR-0024](../adr/0024-diagram-token-promotion-and-brand-wiring.md) (token
promotion and brand wiring); those records stay authoritative.

Audience: contributors working on the diagram transform, render, or theming, and
site authors who need the theming and CSP consequences.

## The pipeline

```mermaid
flowchart TD
  A["Markdown: mermaid fence + leading %% metadata block"]
  A --> B["remark plugin: parse %% block, strip the lines,<br/>inject accTitle / accDescr, stash caption on file.data"]
  A --> C["astro-mermaid: fence to pre.mermaid<br/>(build-time fence transform only)"]
  B --> D["rehype plugin: read file.data,<br/>wrap pre.mermaid in figure + figcaption"]
  C --> D
  D --> E["Static HTML: figure + figcaption + pre.mermaid<br/>+ accessibility statements"]
  E --> F["client render owner: read --dk-diagram-* into themeVariables,<br/>draw the SVG, re-render on a data-theme change"]
  F --> G["rendered, self-named SVG"]
```

## The metadata transform

The metadata block is parsed at build, not in the browser. The split across two
pipeline stages is deliberate, so ordering is fixed by stage rather than by
fragile plugin registration order.

- **remark** parses the leading `%% key: value` block off the fence, strips the
  matched lines, injects the Mermaid accessibility statements (`accTitle` and
  `accDescr`) after the diagram-type declaration line, and stashes the caption
  fields on `file.data`. `astro-mermaid` turns the fence into
  `<pre class="mermaid">` as its build-time fence transform.
- **rehype** reads `file.data` and wraps the `<pre class="mermaid">` in a
  `<figure>` with a `<figcaption>`. remark always runs before rehype, so the
  caption data is present by the time the wrapper is built.

The four fields are `title`, `description`, `attribution`, and `source` — the
non-technical set an author actually needs. `accTitle` supplies the accessible
name (falling back to `description` when `title` is absent); `accDescr` supplies
the accessible description; the visible `<figcaption>` carries `description` and
`attribution`. The field set is closed, so an unknown `%%` line stays a Mermaid
comment and a `%%{ init }%%` directive is never read as metadata.

## The render owner

Exactly one client loop touches any `<pre class="mermaid">`. It reads the
`--dk-diagram-*` custom properties off `:root` into a Mermaid `theme: 'base'`
`themeVariables` object, renders each diagram, and re-renders on a `[data-theme]`
change through a `MutationObserver`. `astro-mermaid` runs with `autoTheme: false`
and its own client render disabled, so it never competes for the same nodes — one
owner means no double render and no wrong-theme flash. `mermaid` runs at
`securityLevel: 'strict'`.

### Token to `themeVariables` map

The diagram tokens are the mapping source; Mermaid's `themeVariables` are the
target. Only `--dk-diagram-*` feeds Mermaid — never the wider `--dk-*` catalog,
never Starlight's `--sl-*`. The map is fixed:

| `--dk-diagram-*` token | Mermaid `themeVariables` target |
| --- | --- |
| `node-fill` | `primaryColor`, `mainBkg`, `edgeLabelBackground` |
| `node-border` | `primaryBorderColor`, `nodeBorder`, `clusterBorder` |
| `node-text` | `primaryTextColor`, `nodeTextColor` |
| `edge` | `lineColor` |
| `subgraph-title` | `titleColor` |
| `cluster-fill` | `clusterBkg` |

The tokens live in the Default catalog with light and dark values and in the
brand token layer, so a vanilla site is themed in both modes and a branded site
renders its motif with no per-diagram styling. See
[theming](./theming.md) and [ADR-0024](../adr/0024-diagram-token-promotion-and-brand-wiring.md)
for the token catalog and the brand wiring.

## The opt-in seam

Diagrams are off by default. A site enables them through the toolkit preset,
which registers the fence transform, the remark and rehype plugins, and the
render owner. A site that authors no diagrams pulls in none of the diagram
runtime, so the feature costs nothing where it is unused.

## The two shells

The transform and the render owner are shared; two shells host them.

- **Documentation pipeline.** Regular pages run the remark and rehype plugins in
  the Markdown pipeline and load the render owner as a page client script. This
  is the common path for docs.
- **`DeckLayout`.** The out-of-frame reveal.js deck bypasses Starlight, so it
  loads the same render owner from its own browser-only client `<script>`,
  mirroring the deck's `reveal-init` pattern. The `--dk-diagram-*` tokens already
  ride the deck's base-token link, so no extra deck token wiring is needed, and
  the demonstrator diagram sits on the active first slide (reveal hides later
  slides, which Mermaid cannot size). See [slide decks](./slide-decks.md).

## Content-Security-Policy note for consumers

Client-side Mermaid injects an inline `<style>` element into each rendered SVG.
A site that sets a Content-Security-Policy must therefore allow
**`style-src 'unsafe-inline'`**, or diagrams render unstyled. The toolkit ships
no CSP of its own, so nothing conflicts today; this is the note a site author
needs when adding one. [ADR-0023](../adr/0023-diagram-render-and-metadata-seam.md)
records the decision — this page is where a consumer finds the consequence.

## Build-time render (dual-mode)

Issue #13 added a **build-time** render for **both Mermaid and PlantUML**
alongside the client render described above ([ADR-0040](../adr/0040-build-time-diagram-render-dual-mode.md)).

- **Mode.** A resolved flag (`DK_DIAGRAM_BUILD_RENDER`, else auto-detect a
  resolvable Playwright Chromium) selects **build** or **client** per build. Build
  mode pre-renders each diagram to a static inline `<svg>` and ships no diagram
  runtime; when no browser is available the build falls back to the client render,
  byte-identical to before. The mode is gate-observable so every diagram gate
  branches on it.
- **Engines.** Mermaid renders via `@beoe/rehype-mermaid` (Playwright/Chromium);
  PlantUML via the toolkit's own remark plugin against a **self-hosted** server
  — never `plantuml.com` (the resolver throws on any such URL). The Mermaid
  packages are exact-pinned; PlantUML has no render dependency
  ([ADR-0090](../adr/0090-plantuml-render-in-the-toolkit.md)).
- **Theme without JavaScript.** Each engine is handed the six `--dk-diagram-*`
  colours as distinct sentinels (Mermaid `themeVariables`, PlantUML `skinparam`);
  a rehype pass rewrites every sentinel in the SVG to `var(--dk-diagram-*)`, so a
  `[data-theme]` toggle re-themes the static SVG by pure CSS. The token contract
  and its contrast guarantees are unchanged.
- **Accessibility + figure.** The `%%` (Mermaid) / `'` (PlantUML) metadata injects
  the accessible name into the SVG (`<title>`/`<desc>`); the same `diagram-figure`
  wraps it in `<figure role="group" aria-labelledby>` + `<figcaption>`.
- **Labels fit their box and stay readable (#369, #370).**
  - *Font.* Mermaid sizes each HTML label's box when it renders the diagram.
    Each build-rendered Mermaid HTML label is measured and shown in one font:
    `Arial, Helvetica, "Liberation Sans", Arimo`, all with Arial's widths. So a
    site font cannot widen a label past its box, unless the reader's device has
    none of these fonts and falls back to a wider sans font. Labels drawn as SVG
    text keep Mermaid's own sizing. Sequence diagram labels are drawn in the
    same stack. C4 diagram labels use Mermaid's C4 font, `"Open Sans",
    sans-serif`, which the toolkit does not set.
  - *Author font.* The site's font does not reach the labels. A `fontFamily` set
    in an `%%{init}%%` directive or front-matter `config`, including
    `themeVariables.fontFamily`, is neither shown nor used for measurement: the
    build drops it, and keeps every other directive value. The sequence diagram
    font keys (`actorFontFamily`, `noteFontFamily`, `messageFontFamily`) have no
    effect either: Mermaid 11.17.1 replaces them with the top-level `fontFamily`.
    The C4 font keys in an author `c4` block (`personFontFamily`,
    `systemFontFamily` and the others) do still apply. Dropping both sets is
    [#458](https://github.com/spec-kitty/doc-kitty/issues/458).
    Fonts set in author CSS are kept: on one node with `classDef` or `style`, or
    in an `%%{init}%%` `themeCSS` rule. Such a label can be measured in one font
    and shown in another, and then overflow its box. With a serif `themeCSS`
    font the clipped part grows with the label, to about a tenth of its width,
    until Mermaid wraps the label. Author fonts are tracked in
    [#412](https://github.com/spec-kitty/doc-kitty/issues/412).
  - *Author fills.* A fill the author sets does not follow the theme. A label on
    an opaque author fill is black or white, whichever contrasts more with it.
  - *See-through fills.* The page shows through, so the label gets black or white
    only if that colour clears 4.5:1 over any page, from black to white.
    Otherwise it keeps its theme colour. Some pale see-through fills, such as
    `rgba(230,230,230,.5)`, keep a theme colour where black would also suit the
    default pages: the rule gives up that case to hold for every brand.
  - *Author colours.* A label colour set with `classDef` or `style` is kept. A
    label colour set in an `%%{init}%%` directive, such as `nodeTextColor`, is not
    treated as the author's: it replaces a token outright.
  - *Author edges.* A flowchart edge colour the author sets, with an
    `%%{init}%%` `lineColor` or a `linkStyle`, does not follow the theme
    either, so a dark one
    vanishes on the dark page and a pale one on the light page. A mid-grey one
    fades on whichever surface is nearest it in brightness. Each edge and its
    arrowhead keep the author's colour in a theme where it clears 3:1 against
    every surface it can sit on there: the page and a subgraph fill, anywhere from
    black to the toolkit's lightest dark surface, or from its darkest light
    surface to white. In a theme where it does not, a rule scoped to that edge's
    id gives it the theme's edge colour. A brand whose dark surfaces are lighter,
    or light surfaces darker, than the toolkit's is not covered by that range.
  - *Check.* `tests/a11y/diagram-legibility.spec.ts` measures every label and
    edge on a fixture page against the pixels behind it, in both themes, at
    1280 px and 390 px.
- **CI + deploy** build-render both engines (Chromium in the build composite; a
  self-hosted PlantUML `services:` container) with a disk cache so an unchanged
  diagram never relaunches the engines. PlantUML has no client renderer, so in
  client mode a ```plantuml block is a plain code fence.
- **The PlantUML service is pinned and sandboxed (#251).** Every workflow runs
  `plantuml/plantuml-server` pinned by digest, with
  `PLANTUML_SECURITY_PROFILE=SANDBOX`. The server's default profile,
  `INTERNET`, would fetch an `!include`/`!includeurl` of a URL while the site
  builds. `SANDBOX` refuses every URL read, so such a diagram renders as an
  error and fails the build. CI proves the refusal against the live service
  before it builds: `dockitty-assert-plantuml-no-remote-include` serves a
  canary on the runner, proves the canary is reachable from inside the service
  container, and then requires the two include fixtures to come back as errors
  with zero canary requests. The no-`plantuml.com` guard keeps diagram source
  from leaving the build. This setting keeps the renderer from reaching out.
  The recommended block is in the
  [consumer guide](../guides/consumer-setup.md#run-the-plantuml-service-hardened).
  The sandbox stays the default. An operator may opt into allowlist or internet
  mode, and the include check then verifies the running service against that
  declaration: see
  [ADR-0074](../adr/0074-plantuml-external-include-opt-in.md) and
  [Allowing external includes](../guides/consumer-setup.md#allowing-external-includes).
