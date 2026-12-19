# Native skills drift-gate fixtures

Fixtures for `src/tests/native-skills.test.ts`, the gate that fails when a shipped
skill (`src/skills/*/SKILL.md`) contradicts its sources: the vocabulary
(`src/lib/vocabulary-core.mjs`), `src/package.json` (`bin`, `version`) and the served
routes (`SURFACE_ROUTES` in `src/lib/served-surfaces.ts`).

- `base/<skill>/SKILL.md`: a minimal valid skill per shipped name. The gate must find
  nothing in it (the negative control). `{{version}}` stands for the package version.
- `seeds.yaml`: one positive control per check. Each seed mutates one skill so that it
  breaks exactly one rule, and the gate must report exactly that check id. Each seed
  runs against both the base fixture and, in memory, the shipped skill.

The shipped skills are never edited by the test.
