---
title: "ADR-0091: A consumer-written sidebar can mark a group's index"
description: In a sidebar the consumer writes, a marked first link makes its group's label the link to that page. An unmarked sidebar is still rendered exactly as written.
doc_status: active
updated: 2026-12-16T00:00:00Z
type: ADR
kind: ADR
authors:
  - process:claude-code
related:
  - adr/0075-sidebar-carrier-renders-own-sublist-on-opt-in
  - adr/0063-sidebar-carrier
  - guides/consumer-setup
---

# ADR-0091: A consumer-written sidebar can mark a group's index

## Status

Proposed (2026-12-16).

Amends one consequence of
[ADR-0075](./0075-sidebar-carrier-renders-own-sublist-on-opt-in.md): "A
consumer-written sidebar is not shaped, so it has no index markers: with
`titleIsIndex` on, each of its groups renders with the plain toggle." Its
decisions stand, and ADR-0075 stays as written.

## Context

`sidebar: { titleIsIndex: true }` makes a generated group's label the link to
its index page and drops the separate "Overview" entry
([ADR-0075](./0075-sidebar-carrier-renders-own-sublist-on-opt-in.md)). The
`sidebar` option is either that options object or the consumer's own Starlight
sidebar, so a site that writes its sidebar cannot ask for it at all.

A site writes its sidebar when its reading groups are not its folders (#463).
Such a site lists each group's overview page as the group's first child, and
its readers get the redundant entry that `titleIsIndex` was added to remove.
The only ways out today are to give up the grouping, or to override the
`Sidebar` component in the site, which
[ADR-0063](./0063-sidebar-carrier.md) keeps to the toolkit.

In Starlight 0.42.6 a group has only `label`, `items`, `collapsed` and `badge`.
A link has `attrs`, which reach the route's sidebar entry unchanged. The
renderer already finds a generated group's index by the attribute
`data-dk-group-index` on the group's first link, which route shaping sets.

## Decision

1. **The consumer marks the index link.** In a sidebar the consumer wrote, a
   link with `attrs: { 'data-dk-group-index': '' }` that is the first item of a
   group is that group's index. The group's label becomes the link to it, the
   link is not listed again, and the group gets the chevron of ADR-0075. The
   attribute is now part of the public contract, and the toolkit exports its
   name as `GROUP_INDEX_ATTR` from `@open-kitty/doc-toolkit/config`, so a
   consumer writes `attrs: { [GROUP_INDEX_ATTR]: '' }` and a rename is a type
   error, not a silent miss.
2. **The mark is the opt-in.** A sidebar with at least one mark is rendered by
   the toolkit's sublist. A sidebar with none is rendered by Starlight, with
   the same bytes and CSS as before. This holds for `sidebar: [...]` and for
   `starlight.sidebar`. A marked consumer sidebar turns the title-as-index
   rendering on whatever `sidebar: { titleIsIndex: false }` says, because
   shaping is off for a sidebar the consumer wrote.
3. **Nothing is inferred and nothing is reshaped.** The toolkit does not guess
   an index from a folder, a label or an address. Order, labels, nesting and
   `collapsed` stay as written. The marked page need not be a folder's index,
   because a consumer's group need not be a folder.
4. **A misplaced mark stops the build.** On an item that is not first in a
   group, on a top-level item, on a group, on an `autogenerate` item or in its
   `autogenerate.attrs`, the renderer would drop the mark
   silently. Config validation throws a `[dk-config]` error that names the
   item.
5. **The group's `details` id comes from the index page's address** when the
   group has no directory. Generated groups keep their directory id.
6. **The index link stays in the route data**, as in ADR-0075 decision 6, so
   previous and next links still pass through it.

## Consequences

### Positive

- A site with logical groups gets the same section behaviour as a generated
  sidebar: the title opens the overview, and nested groups behave alike.
- A site that does not use the mark cannot be affected. The control in
  `consumer-sidebar-group-index.test.ts` builds the same sidebar unmarked and
  requires Starlight's own rendering.

### Negative

- An internal attribute becomes public, so it cannot be renamed without a
  migration. The exported constant keeps a consumer who uses it from retyping
  the string.
- A marked link's own label is not shown in the sidebar. It still names the
  page in previous and next links.
- An `autogenerate` item inside a consumer's group is not shaped, so the pages
  it lists cannot be marked. A consumer who wants a marked index for such a
  group lists its pages.

### Neutral

- Two groups that mark the same page would share a `details` id. A sidebar
  that lists one page twice is already a mistake a consumer's own navigation
  check should catch.
- This does not answer #463. Logical groups in a generated sidebar are still
  open there. This removes one cost of the interim it describes.

## Alternatives considered

- **Let `titleIsIndex` apply to a consumer-written sidebar by inference**
  (first link of a group, or the link whose address is the group's folder).
  It would change sidebars that are promised to be used as written, and it
  fails for groups that are not folders.
- **A wrapper or a new `sidebar` object form with `items` and options.** More
  surface than the need: the mark already exists in the renderer, and
  Starlight carries `attrs` for us.
- **Tell consumers to type the attribute name** and keep the constant
  internal. A misspelling is then silent: the sidebar is rendered by
  Starlight, unmarked. Exporting `GROUP_INDEX_ATTR` costs one line.
- **Leave it to each consumer to override `Sidebar`.** Every such site would
  copy Starlight's internals without the parity test that guards this copy.
