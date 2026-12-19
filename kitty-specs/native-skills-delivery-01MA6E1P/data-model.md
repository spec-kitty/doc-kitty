# Data model: Native skills delivery

There is no runtime data. The entities are files and their invariants.

| Entity | Fields | Invariants |
|---|---|---|
| **Native skill** (`src/skills/<name>/SKILL.md`) | frontmatter: `name`, `description` (Agent Skills fields only); body: triggers, workflow, consumer commands, links, a provenance line | `name` equals the directory name. It never names a repo-internal path (`node src/`, `../../`, `pnpm generate:`). Every `dockitty-*` is in `src/package.json` `bin`. Every `/api/*` is a served route. Listed vocabulary values equal `vocabulary-core.mjs`. |
| **Retained skill** (find, write) | as above | Carries toolkit-operation material. It may restate vocabulary values only under the gate. |
| **Thin skill** (scaffold; convert if kept) | as above | At most 60 lines (NFR-002). It says it summarises, and it links to a source that resolves without Charter or Spec Kitty. A pack id appears only as provenance. |
| **Provenance line** | source repository and path, toolkit version or tag, and "based on Common Docs spec v1.2 (MIT)" where it applies | It is in the body or under `metadata`, not in a top-level non-spec key. |
| **Authoritative source** | `docs/context/convention.md`, `docs/guides/*`, the Kitty Variation procedures and styleguide | Linked by tag-pinned GitHub URL until #501 publishes. |

## States

A shipped skill copy is in one of three states:

- **current**: it matches its source;
- **drifted**: the shipped copy was edited;
- **stale**: the source changed and the copy didn't.

The gate reports drifted and stale separately (S-13).
