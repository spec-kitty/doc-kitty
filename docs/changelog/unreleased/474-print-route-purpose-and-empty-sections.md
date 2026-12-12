---
section: Fixed
---

- **Turning on section PDFs no longer fails the build on a long section purpose
  or an excluded section (#474).** Before, a section whose `purpose` in
  `sections.yaml` ran over 180 characters failed the build with "description:
  Too big", and a folder the site excludes, or a registered section with no
  folder, still got a print document. Now the cover prints the whole purpose
  and the page description is shortened to fit. A section with no page on the
  site gets no print document, no manifest entry and no PDF. A section the
  build generates, such as the glossary, still prints. See
  [Printing and PDF](docs/guides/printing-and-pdf.md).
