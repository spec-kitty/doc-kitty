---
affected_files: []
cycle_number: 1
mission_slug: native-skills-delivery-01MA6E1P
reproduction_command:
reviewed_at: '2026-12-19T10:27:16Z'
reviewer_agent: reviewer-renata
wp_id: WP03
---

# WP03 review (reviewer-renata) — changes requested

Verified: 43/43 tests pass (skills-install, bin-file-mode, package-runtime-deps); `npm pack --dry-run` lists exactly the three `skills/*/SKILL.md`, nothing from `agents/`; no pre/install/postinstall/prepare hook in either package.json; no new dependency, no lockfile change; bin mode 100755; marker sha256 = tree hash of exactly the copied files (check reports `current` after install); skill names are regex-filtered so `..` cannot occur; foreign dirs are refused and left byte-identical.

## Findings

1. [MEDIUM] src/scripts/skills-install.mjs:remove/check — `assertRootUsable` (rejects a symlinked root) runs only in `install`. `remove --target r` with `r -> /elsewhere` deletes marked skill dirs under the symlink target (probe reproduced). Apply the same root check (lstat, not a symlink) to `remove` and `check`, and add a test.
2. [MEDIUM] src/tests/skills-install.test.ts:"refuses a skill path that is a symlink" — refusal test has no positive control on the same fixture and does not assert the reason. Assert the stderr names the path, then remove the symlink and show install succeeds.
3. [LOW] src/scripts/skills-install.mjs:filesUnder/treeHash — symlinks inside an installed copy are treated as files and followed: a symlinked subdir crashes with an uncaught EISDIR stack trace; a symlinked file pulls bytes from outside the root into the hash. Walk with lstat, treat any non-regular entry as `drifted`, and fail with a clear message.
4. [LOW] src/scripts/skills-install.mjs:parseArgs — only the last path component is checked; `.claude -> /elsewhere` makes `--harness claude` write outside the project. Either refuse when `realpath(root)` leaves `realpath(cwd)` for `--harness`, or document it.

## Beyond-prompt extensions
- `remove` keeps a drifted copy unless `--force-owned`: sound (same rule as install, all-or-nothing, decided before writing). Keep.
- `check` reports `missing`/`foreign`: sound and needed for totality; record in IC-05 that they exit 1.
