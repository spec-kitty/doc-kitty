---
section: Fixed
---

- **The link gate no longer reports a link to a sibling site on the same
  GitHub Pages origin.** Before, with `--site`, every same-origin absolute URL
  in `rss.xml`, `llms.txt` or the agent API that lacked the site's base failed
  as a base-less self-link. On an organisation's Pages origin
  (`https://<org>.github.io/<repo>/`) that includes a page citing another
  project's site, such as a release index. Now such a URL is reported only
  when, read as a route of this site, it names a page or file the build
  emits, which is the base-less self-link the check exists to catch.
