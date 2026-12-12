---
title: "ADR-0088: Require a field when a page has a given status"
description: The charter's required_fields axis gains when_status, which makes a field required for pages with a named doc_status. The gate and the build enforce it in parity.
doc_status: active
updated: 2026-12-12T00:00:00Z
type: ADR
kind: ADR
authors:
  - process:claude-code
related:
  - adr/0042-native-documentation-charter
  - adr/0035-vocabulary-core-consolidation
  - adr/0065-kind-required-again
  - guides/consumer-setup
---

# ADR-0088: Require a field when a page has a given status

## Status

Accepted on 2026-12-12, by operator ruling on PR #470 ([acceptance
record](https://github.com/spec-kitty/doc-kitty/pull/470#issuecomment-7651327265)).
Proposed on 2026-12-12, with #465. It extends the `required_fields` axis of
[ADR-0042](0042-native-documentation-charter.md) and does not edit that ADR.

## Context

ADR-0042 gave the charter a `required_fields` axis, but the axis holds a single
required set for all pages. A charter can relax a field with
`required_fields.optional`. It cannot say "a field is required **when** a page
has status X".

A consumer, Wayfinder, needs that rule. Its ADR-0001 defines approval in the page
itself: a knowledge page is approved when its `doc_status` is `active` and its
frontmatter carries a `verified` entry. Its consequences record the gap: Doc Kitty
does not check that an `active` page carries `verified`, so until a check exists
the rule relies on review. The toolkit already parses `verified` as a list of
`{by, at}` stamps, and #279 renders it. Nothing enforces it.

Doc Kitty is a general-purpose documentation toolkit. It must not hard-code one
consumer's authority model. Each consumer states its own rule.

## Decision

1. **A charter key: `required_fields.when_status`.** It maps a status to the
   fields that a page with that `doc_status` must carry:

   ```yaml
   # _meta/charter.yaml
   required_fields:
     when_status:
       active: [verified]
   ```

   The rule adds to the global required set and does not replace it. It composes
   with `optional`: a charter can relax `updated` for all pages and still require
   it on `active` pages.

2. **Parsed in the pure core, failing closed at load.** `vocabulary-core.mjs`
   parses the key beside `required_fields.optional` and checks it against the
   legal status set (canonical statuses plus any `statuses.add`). The charter
   fails to load, with a message naming the key, when:
   - `when_status` is not a mapping;
   - a status is not in the legal set (add it under `statuses.add` first);
   - a value is not a list of strings;
   - a field is not one the build schema declares, or is one the build fills
     with a default (`doc_status`, `sidebar`, `agent`).

   The last check keeps the two arms in parity. The build schema drops any key
   it does not declare, so the build could never find such a field. A defaulted
   field is always present in the build, so the build could never miss one. The
   allowed set is `STATUS_GOVERNABLE_FIELDS`. A parity test holds it equal to the
   schema's keys.

3. **v1 checks presence only.** A field counts as missing when it is absent,
   `null`, a string of only whitespace, an empty list or an empty mapping
   (`verified: []` records no verification). The rule does not constrain the field's content. For example,
   it does not check that `verified[].by` matches `^human:`. Presence answers
   Wayfinder's recorded gap. A content rule needs its own small language (which
   path, which pattern, any or all entries), and the evidence does not show what
   that language must express beyond this one case. Presence-only ships the
   generic part now. A later ADR can add content constraints under the same key
   without breaking a v1 charter.

4. **One check, two arms.** The core's `missingStatusFields` decides the verdict,
   and `statusFieldProblem` words the error. Both arms call them:
   - **The gate.** `dockitty-validate-frontmatter`'s `validate()` takes the
     resolved `whenStatus` and reports a hard problem per missing field.
   - **The build.** The build schema is lenient on presence and cannot see the
     charter, so the check runs in `docKittyDocsLoader`. The loader knows the
     docs root. It reads the rule once per load and checks each entry before the
     draft policy applies, so a draft that the site leaves out is still checked,
     as the gate checks it. The entries cover both those that `glob()` parses and
     those it keeps from an earlier build. One build error then lists every
     violation, each naming the page, the field and the status.

   A page with no `doc_status` is read as `draft` in both arms, because that is
   the build schema's default.

5. **Generated pages are exempt.** Pages that the producer registry owns (the
   glossary, Gherkin feature pages) are exempt in both arms, as they are from the
   other authored-metadata rules. A producer writes their frontmatter, so an
   author cannot add a `verified` stamp to them. Glossary pages are `active`.

6. **Byte-identical without the key.** When the charter does not declare
   `when_status`, the resolved policy, `resolveGovernance()` and the effective
   charter carry no `whenStatus` key. The gate's output and the build's output
   are unchanged.

## Consequences

### Positive

- A consumer can enforce approval in the page itself. Wayfinder's rule becomes
  `when_status: { active: [verified] }`, and an `active` page without
  `verified` fails both the gate and the build.
- The rule is generic: any status, and any field that the schema declares.
- One function decides the verdict for both arms, so they cannot drift apart.
  The parity test also fails when the schema gains a field that is not added to
  the governable set.

### Negative

- Presence is not authority. A page with `verified: [{ by: agent:bot, … }]`
  passes. A consumer that needs a human verifier still relies on review for the
  content of `by`.
- A field added to `docKittyFields` must also be added to
  `STATUS_GOVERNABLE_FIELDS` before a charter can name it. The parity test
  enforces this.

### Risks

- The build check runs in the loader, not in the zod schema. A site that loads
  its docs collection without `docKittyDocsLoader` gets the gate's check but not
  the build's. This is the same posture as the loader's other build-time rules,
  such as route collisions.

## Alternatives considered

- **Enforce in the zod schema.** `docKittyDocsSchema()` has no docs root and
  cannot read the charter. A refinement there would need the root threaded
  through every adopter's `content.config.ts`. That is a breaking change for a
  rule most sites do not declare.
- **Constrain content in v1 (`by: ^human:`).** This is deferred (decision 3).
  The issue left the choice open. A pattern language designed from one data
  point would likely be wrong for the next consumer.
- **Hard-code `active` requires `verified`.** This is rejected. It is
  Wayfinder's authority model, not the toolkit's.
