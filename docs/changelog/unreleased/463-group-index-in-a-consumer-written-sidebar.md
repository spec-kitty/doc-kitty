---
section: Added
---

- **A sidebar you write yourself can make a group's label the link to its index page (#463).** Before, only a generated sidebar could do this, with `sidebar: { titleIsIndex: true }`, so a hand-written sidebar had to list each group's overview as a separate entry. Now, mark the first item of a group with `attrs: { 'data-dk-group-index': '' }`: the group's label opens that page, the page is not listed again, and a chevron opens and closes the group. A sidebar with no mark renders exactly as before, and a mark anywhere else stops the build with a `[dk-config]` message. See [Consumer setup](docs/guides/consumer-setup.md#a-group-index-in-a-sidebar-you-write) and [ADR-0091](docs/adr/0091-group-index-in-a-consumer-written-sidebar.md).
