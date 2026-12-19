---
section: Fixed
---

- **A page's source link is right when the docs tree is outside the site
  folder.** Before, a site with `docsDir: '../docs'` and
  `repository.siteDir: 'site'` linked each page's source as
  `blob/main/site/../docs/…`, which the host does not resolve. Now the path is
  resolved to `blob/main/docs/…`, and a path that would leave the repository
  gets no source link.
