---
section: Fixed
---

- **`dockitty-assert-diagrams` no longer fails a page that only names diagram
  markup in prose.** A code span such as `<div class="plantuml-error">` reaches
  the built page with only its `<` escaped, and the gate read it as a failed
  render. The `plantuml-error` and `language-mermaid`/`language-plantuml`
  checks now match only inside a real tag.
