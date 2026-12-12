---
section: Added
---

- **A charter can require a field when a page has a given status (#465).**
  Before, `required_fields` held one required set for all pages, so a rule such
  as "an `active` page must carry `verified`" was left to review. Now,
  `required_fields.when_status` maps a status to the fields its pages must carry
  (`when_status: { active: [verified] }`). Both `dockitty-validate-frontmatter`
  and the build reject a page that lacks one, naming the page, the field and
  the status. The check is for presence only. Generated pages are exempt. An
  unknown status, a malformed list or an undeclared field fails at charter
  load. Without the key, nothing changes. See
  [ADR-0088](docs/adr/0088-required-fields-when-status.md) and the
  [consumer setup guide](docs/guides/consumer-setup.md).
  The Kitty Variation doctrine pack (1.0.0, unreleased) and the
  `doc-kitty-write` skill now tell agents to leave such a page `draft` rather
  than fabricate the field.
