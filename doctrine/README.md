# Doctrine staged for spec-kitty-open-packs

Doc Kitty owns what the Kitty Variation convention says. It does not author or
ship packs: spec-kitty-open-packs authors, versions and proves packs against the
Charter contract, and Doc Kitty only reads them
([ADR-0079](../docs/adr/0079-kitty-packs-through-a-charter-contract-reader.md)). This
directory is the hand-off between the two: a pack-ready, versioned statement of
the convention that open-packs packages (#467).

| Directory | Pack | Generated from |
|---|---|---|
| [`kitty-variation/`](./kitty-variation/README.md) | `kitty-variation` | `src/lib/doctrine/kitty-variation.mjs` and `src/lib/vocabulary-core.mjs` |

## What the pack holds

Kinds of the vendored packs contract (`src/lib/packs/contract/file-kinds.yaml`):

- a **styleguide**, `kitty-variation`: the convention's rules, with the full
  `type`, `kind` and `doc_status` vocabularies;
- four **procedures** recast from the [`agents/`](../agents/README.md) skills:
  `kitty-variation-scaffold`, `-write`, `-find` and `-convert`;
- a **glossary** context, `kitty-variation`: README-as-index, Hub, `type`,
  `kind`, `doc_status`, section registry, generated page;
- four **anti-patterns**, one file each under `anti_patterns/`:
  `frontmatter-free-index`, `two-index-files-in-one-folder`,
  `editing-generated-output` and `status-in-the-wrong-field`;
- `pack.yaml`, the pack's `README.md` and a `pack-manifest.yaml` with the
  content hashes.

It states the convention, not the Astro toolkit.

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
- `dockitty-read-pack doctrine/kitty-variation` reports any warning, or the
  manifest does not verify;
- the styleguide misses a status, `type`, `kind`, required field or canonical
  section of the vocabulary;
- [`docs/context/convention.md`](../docs/context/convention.md) lists other
  statuses, required fields, `type` or `kind` values than the vocabulary;
- the content's digest is not the `PACK_RELEASES` entry of the current
  version, the current version is not the highest listed, or two versions share
  a digest. `pack.yaml` counts, without its `pack_version` line, so a
  dependency change is a content change.

## Qualifying against the Charter contract

The drift test proves the pack is generated, current and readable. It does not
prove the pack is valid: Doc Kitty's reader classifies files and does not judge
them (ADR-0079 D3), and Doc Kitty keeps no copy of Charter's validation. #503
shipped a styleguide that the reader accepted and Charter's contract refused.

So qualify the pack with Charter's own tools whenever its content changes,
before the release that carries it:

- validate `doctrine/kitty-variation/` against a named `contract-packs-*`
  release of spec-kitty-charter: its `packs-contract.tar.gz` (check the
  published sha256) with a JSON Schema validator, such as open-packs'
  `scripts/ci/validate_pack_schemas.py --contract <dir>`, or with the charter's
  `pack-doctor` (`validate --round-trip --full`) from a `service-v*` release;
- name the contract release and the result in the pull request.

Once open-packs packages the pack, its CI runs both checks at its own Charter
pin on every change. That is the standing gate.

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
