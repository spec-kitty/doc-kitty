---
section: Fixed
---

- **A page's source link names the file's repository path when the docs tree
  is outside the site folder.** Before, a site with `docsDir: '../docs'` and
  `repository.siteDir: 'site'` showed each page's source link as
  `blob/main/site/../docs/…`, which is how it appears when copied and in
  machine outputs. Now it is `blob/main/docs/…`, and a path that would lead out
  of the repository gets no source link.
