---
work_package_id: WP03
title: Ship the skills and the install command
dependencies:
- WP01
requirement_refs:
- FR-001
- FR-010
- NFR-001
planning_base_branch: main
merge_target_branch: main
branch_strategy: Planning artifacts for this mission were generated on main. During /spec-kitty.implement this WP may branch from a dependency-specific base, but completed changes must merge back into main unless the human explicitly redirects the landing branch.
base_branch: kitty/mission-native-skills-delivery-01MA6E1P
base_commit: e7bdc30dc903534d5a10feed00887cc1a173a0c6
created_at: '2026-12-19T10:21:41.622497+00:00'
subtasks:
- T013
- T014
- T015
- T016
- T017
history:
- timestamp: '2026-12-19T10:20:00Z'
  agent: claude
  action: Prompt generated via /spec-kitty.tasks
agent_profile: node-norris
authoritative_surface: src/scripts/skills-install.mjs
create_intent:
- src/scripts/skills-install.mjs
- src/tests/skills-install.test.ts
execution_mode: code_change
owned_files:
- src/scripts/skills-install.mjs
- src/tests/skills-install.test.ts
- src/package.json
role: implementer
tags: []
tracker_refs:
- '#504'
---

# Work Package Prompt: WP03 - Ship the skills and the install command

## ⚡ Do This First: Load Agent Profile

- Use the `/spk-charter-profile-load` skill with `node-norris`, or run `spec-kitty agent profile show node-norris`.
- Then load the action context: `spec-kitty charter context --action implement --json`.
- Also load tactic `supply-chain-install-safety`.

## Objective

1. Ship `src/skills/` in `@open-kitty/doc-toolkit`.
2. Add an opt-in command, `dockitty-skills`, that places the skills in a harness skill root and keeps them there, without touching files it doesn't own.

This is environment provisioning (Native Kitty D3). It is never run on install (Operator decision P-1).

## Context

Read first:
- `plan.md` IC-05 and P-1;
- `research.md` S-11, S-12;
- `src/package.json`, for `files` and `bin`;
- an existing bin script for style, for example `src/scripts/scaffold.mjs`: shebang, argument parsing, exit codes;
- `src/tests/bin-file-mode.test.ts` and `src/tests/package-runtime-deps.test.ts`, which cover any new bin automatically.

Harness roots (RC9 `AGENT_SKILL_CONFIG`, checked in Phase 0):
- `claude` → `.claude/skills/`;
- `agents` → `.agents/skills/` (Codex, Copilot, Gemini, Cursor and others).

## Subtasks

### T013: Ship the skills

- Add `"skills"` to `src/package.json` `files`.
- Verify with `cd src && npm pack --dry-run --json`: the three `skills/*/SKILL.md` appear and nothing under `agents/` does. `agents/` is outside `src/` and can't ship anyway.

### T014: The command

`src/scripts/skills-install.mjs`, with Node built-ins only and no runtime dependencies:

```
dockitty-skills install   (--harness claude|agents | --target <dir>) [--force-owned] [--dry-run]
dockitty-skills check     (--harness … | --target …)     # exit 0 current, 1 stale or drifted, 2 usage
dockitty-skills remove    (--harness … | --target …)
dockitty-skills list
```

- The source is the package's own `skills/` directory, resolved from `import.meta.url`.
- `--harness` resolves against the current working directory, which is the project root.
- Print every file written or removed.
- Behaviour must not depend on the environment beyond the working directory and the arguments.

### T015: Ownership

- Write `.dockitty-skill.json` into each installed skill directory with `{ "package": "@open-kitty/doc-toolkit", "version": <version>, "skill": <name>, "sha256": <content hash> }`.
- **Refuse** (exit 1, with a clear message) to write into an existing `<root>/<name>/` that has no marker: it isn't ours.
- `update` (install over an existing marked copy) replaces it.
- If the installed `SKILL.md` hash differs from the marker's hash, the copy was edited locally (drift). Refuse unless `--force-owned` is given.
- `check` reports, per skill, one of `current`, `stale` (package newer) or `drifted` (edited).
- `remove` deletes only marked directories.

### T016: Register the bin

- Add `"dockitty-skills": "./scripts/skills-install.mjs"` to `bin`.
- Commit the file with mode 100755 and a `#!/usr/bin/env node` shebang.
- Run `bin-file-mode.test.ts` and `package-runtime-deps.test.ts`.

### T017: Tests

`src/tests/skills-install.test.ts` uses temporary directories and the real script (the production path, not a helper). It covers:
- install into `--target`;
- `check` reports `current`;
- edit a file, then `check` reports `drifted` and `install` refuses;
- a pre-existing unmarked `doc-kitty-find/` is refused and left byte-identical (pair that with a successful install on the same fixture, as the positive control);
- `remove` deletes only marked directories;
- `--dry-run` writes nothing.

## Definition of Done

- `npm pack --dry-run` lists `skills/doc-kitty-{find,write,scaffold}/SKILL.md`.
- All of `skills-install.test.ts`, `bin-file-mode.test.ts` and `package-runtime-deps.test.ts` pass.
- No `postinstall`, `preinstall` or `prepare` hook is added, anywhere.
- The command never writes outside the chosen root.

## Risks and reviewer guidance

- **Supply-chain install safety.** Reviewers check that nothing runs implicitly, and that a foreign directory is never overwritten.
- **Scope.** Keep it small. A global (`$HOME`) install is out of scope.
