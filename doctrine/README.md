# Doctrine staged for spec-kitty-open-packs

Doc Kitty owns what the Kitty Variation convention says. It does not author or
ship packs: spec-kitty-open-packs authors, versions and proves packs against the
Charter contract, and Doc Kitty only reads them
([ADR-0079](../docs/adr/0079-kitty-packs-through-a-charter-contract-reader.md)). This
directory is the hand-off between the two: the convention stated as doctrine
files, which open-packs copies into its `writing` pack (#467, #503). The pack is
`writing`: Doc Kitty stages no pack of its own, and `writing`'s version governs
a release of these files.

| Directory | Copied into | Generated from |
|---|---|---|
| `kitty-variation/` | open-packs `packs/writing/` | `src/lib/doctrine/kitty-variation.mjs` and `src/lib/vocabulary-core.mjs` |

## What the directory holds

Kinds of the vendored packs contract (`src/lib/packs/contract/file-kinds.yaml`),
laid out as `writing` lays them out:

- a **styleguide**, `kitty-variation`: the convention's rules, with the full
  `type`, `kind` and `doc_status` vocabularies;
- four **procedures** recast from the [`agents/`](../agents/README.md) skills:
  `kitty-variation-scaffold`, `-write`, `-find` and `-convert`;
- a **glossary** context, `kitty-variation`: README-as-index, Hub, `type`,
  `kind`, `doc_status`, section registry, generated page;
- four **anti-patterns**, one file each under `anti_patterns/`:
  `frontmatter-free-index`, `two-index-files-in-one-folder`,
  `editing-generated-output` and `status-in-the-wrong-field`;
- the **Kitty structural-lint policy**, an asset under `assets/`:
  `kitty-variation-structural-lint.config.yaml` and its descriptor.

It states the convention, not the Astro toolkit.

### The structural lint

`writing`'s structural lint (`docs_structural_lint.py`) fails a conforming Kitty
tree under its default policy: the default does not sanction `presentations/`
and does not exempt `log.md`. Run it with the Kitty policy instead:

```sh
python docs_structural_lint.py --styleguide kitty-variation-structural-lint.config.yaml docs
```

The policy sanctions the canonical sections, requires the canonical fields on
every page but `log.md`, and treats `docs/_meta/` as data. A project that
renames or adds sections in its section registry keeps its own copy.

## Single source, and the drift test

Every file in `kitty-variation/` is generated. Do not edit it:

```sh
pnpm generate:doctrine    # rewrite doctrine/kitty-variation/
pnpm validate:doctrine    # --check: exit 1 on a missing, stale or stray file
```

Every vocabulary value is read from `vocabulary-core.mjs`, the module the
frontmatter validator enforces with. `src/tests/doctrine-kitty-variation.test.ts`
fails when:

- the staged files differ from the generator's output;
- the vendored packs contract does not classify a file as its kind;
- the styleguide misses a status, `type`, `kind`, required field or canonical
  section of the vocabulary, or the lint policy misses a canonical section or
  required field;
- [`docs/context/convention.md`](../docs/context/convention.md) lists other
  statuses, required fields, `type` or `kind` values than the vocabulary.

## Qualifying against the Charter contract

The drift test proves the files are generated, current and classified. It does
not prove they are valid: Doc Kitty's reader classifies files and does not judge
them (ADR-0079 D3), and Doc Kitty keeps no copy of Charter's validation. #503
shipped a styleguide that the reader accepted and Charter's contract refused.

So qualify the files with Charter's own tools whenever their content changes,
before the release that carries them:

- validate each file in `doctrine/kitty-variation/` against its kind's schema in
  a named `contract-packs-*` release of spec-kitty-charter: its
  `packs-contract.tar.gz` (check the published sha256), with any JSON Schema
  (Draft 2020-12) validator;
- name the contract release and the result in the pull request.

The whole-pack checks (open-packs' `validate_pack_schemas.py` and the charter's
`pack-doctor`, `validate --round-trip --full`) need a pack, so they run in
open-packs CI on `writing`, at its own Charter pin, once the files are copied.
That is the standing gate.

## Hand-off to open-packs

- **Where the files go.** Copy `doctrine/kitty-variation/` to
  `packs/kitty-variation/` in spec-kitty-open-packs, unchanged. Keep `pack_id`
  (`01M9MHBXMZCHX455GTQ7JXF04R`): it was minted once and is the pack's identity.
  Open-packs adds what is its own to add: the DRG fragment and graph wiring,
  its `<pack>.source.yaml` tree digest, and its CI.
- **Dependency.** The descriptor declares `pack_level: org` and `depends_on` the
  `writing` pack (`01M75HSYS69RYRFPB4WCC5AC9D`, `>=3.6,<4`). At the pinned
  open-packs commit there is no separate `common-docs` pack: the base Common
  Docs guidance is the `common-docs-*` tactics and toolguide in `writing`. If
  open-packs splits it into its own pack, change `BASE_PACK` in the source
  module to point at that pack.
- **Update cadence.** The pack version moves with the convention, not with every
  toolkit release. `PACK_RELEASES` in the source module is an append-only map
  from each pack version to the digest of its content. A change that alters the
  generated content adds a new version entry in the same change (semver: a new
  rule or term is minor, a changed or removed rule is major, a wording fix is a
  patch). The test fails until the current content matches the newest entry.
  Re-pinning an already-listed version instead is an edit to a released line,
  which review must refuse once that version has shipped. A change to
  `vocabulary-core.mjs` that touches the statuses, `type` or `kind` sets,
  required fields or canonical sections changes the content too. After the Doc
  Kitty release, open-packs copies the directory again.
- **Retiring the skills.** Once open-packs ships the pack, the `agents/` skills
  point to it and are then retired.

Publishing the pack in open-packs does not gate a Doc Kitty release.
