# Research: Native skills delivery

## Discovery (2026-12-19)

Source: the read-only assessment (Op `01MA6DFPJ69CR8E35S37VFCE5K`), kept whole in
[research/assessment-2026-12-19.md](./research/assessment-2026-12-19.md) and
summarised in #504.

### Decisions

| # | Decision | Rationale | Evidence |
|---|---|---|---|
| D-1 | Keep the native skills; don't retire them when open-packs ships the pack | The pack states the convention only. The skills also carry toolkit-operation material nothing else carries. | `doctrine/README.md` ("states the convention, not the Astro toolkit"); Wayfinder `research/operation-front-door-2026-12/design.md` §11 (no toolguide for Doc Kitty's toolkit); Native Kitty D1, D4 |
| D-2 | Don't reduce the skills to pointers into Spec Kitty or Charter | That would be unnecessary compulsory mediation for a toolkit with no Spec Kitty runtime dependency | Native Kitty D2; ADR-0042 |
| D-3 | find and write are retained; scaffold is thin; convert is a pointer or retired | Operator, 2026-12-19, relayed by the Root Dispatcher | #504 |
| D-4 | Implement after #503 | Same generator, `src/lib/doctrine/kitty-variation.mjs` | #503 |

### Evidence of the gaps

- **Not delivered to consumers.** `@open-kitty/doc-toolkit`'s `files` omits `agents/`. The skills' links (`../../docs/context/convention.md`) and commands (`node src/scripts/*.mjs`) are repo-internal; consumers have `pnpm exec dockitty-*` (`src/package.json` `bin`).
- **Drifted:**
  - "twelve sections": `vocabulary-core.mjs` also has `presentations`.
  - "README.md, not index.md": `index_basename` is configurable (`convention.md`).
  - write step 5 says to hand-edit `adr/README.md`: it's generated (ADR-0032, `dockitty-adr-index`).
- **Unsourced.** The `stale_after` durations appear only in `doc-kitty-write`.
- **The pack already corrects the drift.** Its procedures say "unless that index is generated" and list 13 sections. The pack is generated and drift-tested; the skills aren't.

### Open questions (for plan)

1. The delivery mechanism, and the harnesses targeted. Candidates:
   - (a) generate the skills from the doctrine source under the drift test;
   - (b) ship them in the npm package;
   - (c) serve them via `doc-kitty-mcp`.

   The standing orientation requires an adversarial squad before this design.
2. `doc-kitty-convert`: pointer or retire.
3. The `stale_after` durations' source, and whether they're normative.
4. An Open Packs toolguide for toolkit operation (out of scope unless the Operator decides otherwise).

### Not verified

- I didn't load the skills in any harness.
- I didn't check consumer copies of `agents/`.
- I didn't compare with the upstream Common Docs skills.
