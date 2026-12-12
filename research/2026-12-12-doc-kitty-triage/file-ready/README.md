# Filing manifest for G1–G11 (Architect ruling R-3, 2026-12-12)

> **Filed by the dispatcher on 2026-12-12:** G1 #474 (0.8.0), G2 #475, G3 #476,
> G4 #478, G5 #477, G7 #479, G8 #480, G9 #481, G10 #482, G11 #483. G6 was posted
> as a comment on #465.

This session's permission policy refused issue creation. The bodies below are
ready to file verbatim. The duplicate check was run against all 472 issues and
PRs on 2026-12-12 at about 12:35 UTC. No duplicates were found, apart from G6.

- **G6** belongs to the open #465 (PR #470). It is posted as a comment there,
  not as a new issue.
- **G1** is new. The print-route defect was found after #462 merged. It is
  related to #377 and #381.
- The other matches were only related, not duplicates: G2 to #392 and #381; G3
  to #373, #312 and #309; G4 to #289; G5 to #150 and #324.
- **Kind** is stated in each body (defect, capability gap or design proposal).
  The repository has no labels for these kinds, so `bug` or `enhancement`
  carries the kind and no label was created.
- **Milestone:** 0.8.0 only for G1, which is in R-1's scope. The rest are left
  without a milestone, since there is no 0.9.0 milestone.

| G | Body | Title | Labels | Milestone |
|---|---|---|---|---|
| G1 | `file-ready/G1.md` | Print routes: a section purpose over 180 characters fails the build, and excluded or empty sections still get a route | bug, priority:P1 | 0.8.0 |
| G2 | `file-ready/G2.md` | dockitty-pdf: scale the client-mode diagram wait with the diagram count, and name the remedy when it times out | enhancement, priority:P2 | none |
| G3 | `file-ready/G3.md` | A site policy for listing published drafts in hubs and site search (and, optionally, agent surfaces) | enhancement, priority:P2 | none |
| G4 | `file-ready/G4.md` | Collections: tag pages and a listing block that selects pages by tags, type, kind or doc_status | enhancement, priority:P2 | none |
| G5 | `file-ready/G5.md` | Rewrite relative links that leave the docs tree, or point into an excluded folder, to a configured repository URL | enhancement, priority:P2 | none |
| G7 | `file-ready/G7.md` | Consumer builds warn about empty optional collections and a missing 404 entry | bug, priority:P3 | none |
| G8 | `file-ready/G8.md` | Frontmatter errors that name the fix: an unquoted colon in a value, and an over-long description | enhancement, priority:P3 | none |
| G9 | `file-ready/G9.md` | A diagram syntax check that also covers client-mode sites, before the build | enhancement, priority:P2 | none |
| G10 | `file-ready/G10.md` | Defined identifiers: register IDs that pages define (e.g. INV-13, D-12) with an index, collision check and next-free lookup | enhancement, priority:P3 | none |
| G11 | `file-ready/G11.md` | Bundle a set of pages into one portable Markdown document | enhancement, priority:P3 | none |
| G6 | `file-ready/G6-comment-on-465.md` | (comment on #465) | — | (#465 is already 0.8.0) |

**Cross-references to update after filing:** G4 refers to G3, and G11 refers to
G5. Replace "G3" and "G5" with the numbers they are filed under.
