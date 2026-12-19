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
| D-3 | find and write are retained; scaffold is thin; convert is a pointer or retired (later decided: retired, plan P-2) | Operator, 2026-12-19, relayed by the Root Dispatcher | #504 |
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
2. ~~`doc-kitty-convert`: pointer or retire.~~ Decided: retire (plan P-2).
3. The `stale_after` durations' source, and whether they're normative.
4. An Open Packs toolguide for toolkit operation (out of scope unless the Operator decides otherwise).

### Not verified

- I didn't load the skills in any harness.
- I didn't check consumer copies of `agents/`.
- I didn't compare with the upstream Common Docs skills.

## Phase 0: adversarial squad on the delivery mechanism (2026-12-19)

The squad ran `procedure:adversarial-squad-deployment` at the ad-hoc decision point-cut. Its question: how should Doc Kitty's native skills reach consumers, and for which harnesses? There were four delegates, each loading its own profile (route 2), all read-only:

- `architect-alphonso`, architectural fit;
- `researcher-robbie`, prior art and harness facts;
- `node-norris`, feasibility and cost;
- `reviewer-renata`, the **opposed** lens.

The brief is in this session's scratchpad. The verdicts are summarised below. One model family did all the work, so this is not independent corroboration.

### Convergence

All four reject (c), serving the skills through MCP:
- the MCP package is private and unpublished;
- it is "a pass-through projection" over a site corpus;
- MCP prompts are not `SKILL.md` files;
- it would add a running server as compulsory mediation (D2).

All four choose (b), shipping the skills in the npm package, as the primary mechanism. Three of the four reject generating the skill bodies from the pack generator. The researcher would accept generation once #503 lands.

### Checked first-hand by the coordinating session

| Claim | Check | Result |
|---|---|---|
| Consumers can't reach `agents/`; the package root is `src/` | `src/package.json` `files`; `agents/` is at the repo root | Holds |
| RC9 skill roots | `specify_cli/core/config.py::AGENT_SKILL_CONFIG` | Holds. `claude` → `.claude/skills/`; copilot, gemini, cursor and others → `.agents/skills/` plus their own root |
| `stale_after` durations come from upstream | Upstream Common Docs `specification.md` line 85 (`stale_after` row): "+ 6 months" / "+ 12 months" | Holds. Upstream v1.3 (`abe99d7`) relicensed to CC-BY-4.0 |
| Package contents are checked by `npm pack --dry-run` | `tests/consumption/consumption-gap.test.ts` | Holds |
| `bin-file-mode` and `package-runtime-deps` tests exist | `ls src/tests/` | Holds |
| `scenarios.json` and the agent API are already in guides | grep `docs/guides/` | Holds (`authoring.md`, `consumer-setup.md`, `mcp-server-quickstart.md`) |
| Those guides and `convention.md` are published | #501; `example/docs/` has no convention page | **Does not hold.** Two delegates assumed a "published convention page"; none exists today |
| `npx skills sync` discovers `skills/<name>/SKILL.md` in dependencies | Researcher read the npm registry and the vercel-labs docs | **Not re-checked** first-hand; marked unverified |

### Dispositions

Every finding gets one disposition (accepted, changed, or deferred with a rationale).

| # | Finding (lens) | Disposition | Where |
|---|---|---|---|
| S-1 | Don't generate skills in `kitty-variation.mjs` / `doctrine/`: digest, C-002, #503 contention (architect, implementer, reviewer) | accepted | plan.md IC-02; C-002 |
| S-2 | One tree only, under `src/` (`src/skills/<name>/SKILL.md`); `agents/` becomes a pointer (architect, implementer) | accepted | plan.md, Project Structure |
| S-3 | Hand-author the bodies. Gate or interpolate only the vocabulary values, through a separate module importing `vocabulary-core.mjs` (all but the researcher) | accepted | plan.md IC-02 |
| S-4 | Thin skills point at a pack consumers can't reach; name the pack only as provenance (architect, reviewer) | accepted | spec.md, edge case and US4; plan.md IC-03 |
| S-5 | "Link to the published convention page". The page isn't published (#501) | changed: link to the tag-pinned GitHub source until #501 publishes; then switch | plan.md IC-03; dependency on #501 |
| S-6 | The find skill's material is largely in unpublished guides, so "sole custody" was overstated (reviewer) | accepted: assessment re-baselined. find condenses guides consumers can't read today; it stays retained, not thin, while #501 is open | this file; spec.md, Decided |
| S-7 | FR-001 can be passed by package presence alone; the check must be a harness discovery path (reviewer) | accepted | spec.md FR-001 / SC-001 |
| S-8 | FR-003 is a no-op pass because the gate covers vocabulary only. Also gate `dockitty-*` names against `bin`, `/api/*` paths against the routes, with seeded positive controls (reviewer) | accepted | spec.md FR-007 |
| S-9 | SC-001's denominator is implementer-chosen. Add a forbidden-pattern list and a seeded bad link (reviewer) | accepted | spec.md SC-001 |
| S-10 | NFR-001 misses a bare pack id. Reword it to "every named source resolves without Charter or Spec Kitty" (reviewer) | accepted | spec.md NFR-001 |
| S-11 | Install bin: opt-in only, never `postinstall`, no overwrite of files it doesn't own, provenance marker. It's environment provisioning under D3 (architect, implementer, reviewer) | deferred_with_rationale: optional; the Operator decides whether it is in scope (plan question P-1) | plan.md IC-05 |
| S-12 | Target `.agents/skills/` and `.claude/skills/`; keep the frontmatter to `name` and `description` so one file serves both roots; put provenance in the body or `metadata` (researcher) | accepted | plan.md IC-01 |
| S-13 | Reuse RC9's split between drift (rendered copy edited) and staleness (source changed); don't reuse its runtime delivery through `spec-kitty charter context` (researcher) | accepted | plan.md IC-02 |
| S-14 | Cite `stale_after` as "Common Docs spec v1.2 (MIT)"; never copy v1.3+ text without CC-BY attribution (researcher) | accepted | spec.md FR-008; plan.md IC-03 |
| S-15 | The README's "mirror the upstream" should say "based on" (researcher) | accepted | plan.md IC-04 |
| S-16 | Check the consumer package in `tests/consumption` (`assert-consumer-skills.mjs`) (implementer) | accepted | plan.md IC-01 |
| S-17 | No consumer demand evidence; size the work to match (reviewer) | accepted as an assumption: thin over generated, bin optional | spec.md, Assumptions |
| S-18 | The cost of the drift gate under NFR-003 is unmeasured (implementer) | deferred_with_rationale: measured in implementation; NFR-003 is the threshold | spec.md NFR-003 |

### Decisions after Phase 0

- **Mechanism.** (b): ship the skills in `@open-kitty/doc-toolkit` under `src/skills/`. A separate vocabulary drift gate. (c) is rejected. Full generation (a) is rejected.
- **Harnesses.** Agent Skills `SKILL.md` format; documented roots `.claude/skills/` and `.agents/skills/`.
- **Links.** Tag-pinned GitHub source links now; published site links after #501.
