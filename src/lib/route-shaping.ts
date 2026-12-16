/**
 * Sidebar and table-of-contents shaping — the pure core (FR-011, FR-019..FR-023,
 * NFR-006, C-004; research R5/R6/R7).
 *
 * ## Why this exists
 * Starlight 0.32 autogenerates one sidebar subgroup per directory and labels it
 * with the DIRECTORY NAME, sorted by slug. On the example site that produced
 * `book-one, book-three, book-two`, section index pages in the middle of their
 * group, and a rail reserved for a table of contents holding one link. Starlight
 * offers no per-directory label, so the toolkit post-processes the resolved
 * route data instead.
 *
 * ## Mechanism (T018 spike outcome)
 * Route-data middleware. The spike registered a middleware through the package
 * export `@open-kitty/doc-toolkit/route-middleware`, renamed one group and
 * dropped one page's `toc`, and built the example: the label changed on all 59
 * Starlight-framed pages (the 8 others are out-of-frame decks and redirect
 * stubs), `aria-current` stayed on the right entry, and the page without a `toc`
 * had neither `.right-sidebar` nor `data-has-toc`. The config-time fallback of
 * research R5 was therefore NOT needed. Two things the spike showed that this
 * module answers:
 *   - Starlight computes prev/next BEFORE middleware runs, so a reordered
 *     sidebar needs its pagination re-derived ({@link shapePagination});
 *   - a consumer's `starlight.routeMiddleware` replaces the toolkit's unless the
 *     integration merges the two arrays (done in `config.ts`, toolkit first).
 *
 * ## Shape
 * Everything here is a pure function of its arguments: no filesystem, no
 * `astro:content`, no module state. `config.ts` reads the docs tree and hands
 * the directory metadata to `route-middleware.ts` through a virtual module; the
 * middleware calls these functions. Purity is what makes every page's sidebar
 * agree (the tree is shaped the same way on each page) and what makes two builds
 * byte-identical (NFR-006).
 */
import type { StarlightRouteData } from '@astrojs/starlight/route-data';
import { compareCodeUnit, humaniseDirectoryName, routeOfSlug } from './vocabulary-core.mjs';
import { resolveCappedLabel, type HubCapMap } from './child-cap.js';

// The sidebar child cap's pure API (#341) is re-exported so the shaping seam is
// one import path for the middleware and for the paged hub listing (#342).
export {
  CAPPED_ENTRY_LABEL,
  CAPPED_LABEL_KEY,
  DEFAULT_CHILD_CAP,
  cappedChildHidden,
  isChildCap,
  resolveCappedLabel,
  resolveChildCap,
  type HubCap,
  type HubCapChild,
  type HubCapMap,
} from './child-cap.js';

/** One resolved Starlight sidebar entry (a link or a group). */
export type SidebarEntry = StarlightRouteData['sidebar'][number];
type SidebarLink = Extract<SidebarEntry, { type: 'link' }>;
/** Starlight's table-of-contents route data (`undefined` = no rail). */
export type RouteToc = StarlightRouteData['toc'];
/** Starlight's prev/next route data. */
export type RoutePagination = StarlightRouteData['pagination'];

/** The slice of a docs page the directory metadata is derived from. */
export interface DirectoryMetaInput {
  /** Route slug, no leading or trailing slash (`rhetoric/book-one`). */
  slug: string;
  /** The page's front-matter `title`. */
  title: string;
  /** True when the file is a directory index under the configured index basename. */
  isIndex: boolean;
  /** The page's Starlight `sidebar` front-matter block, when present. */
  sidebar?: { label?: string; order?: number };
}

/** The slug of the folder holding a docs-relative path (`''` for the docs root). */
const folderSlug = (rel: string): string => (rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '');

/**
 * A page's slug as a sidebar href carries it. An index page serves its containing
 * folder's route (`x/index` is served at `/x/`), so it is keyed by the folder; any
 * other page keeps its own id.
 */
export function pageRouteSlug(rel: string, pageSlug: string): { slug: string; isIndex: boolean } {
  const isIndex = routeOfSlug(pageSlug) === routeOfSlug(folderSlug(rel));
  return { slug: isIndex ? folderSlug(rel) : pageSlug, isIndex };
}

/** What a directory's index page says about its sidebar group. */
export interface DirectoryMeta {
  /** The index page's `sidebar.label`, else its `title`. */
  label?: string;
  /** The index page's `sidebar.order`, when declared. */
  order?: number;
  /** Base-free route of the index page (`/rhetoric/book-one/`). */
  indexHref?: string;
}

/** Directory path (`rhetoric/book-one`) → metadata. A directory with no index page has no entry. */
export type DirectoryMetaMap = ReadonlyMap<string, DirectoryMeta>;

/**
 * Build the directory metadata map from the docs entries (T019).
 *
 * Only index pages contribute. The docs root's own index (slug `''`) is skipped:
 * it has no sidebar group. Entries are visited in code-unit slug order so the
 * map's iteration order — and anything serialised from it — does not depend on
 * the order the caller collected them in (NFR-006).
 */
export function buildDirectoryMeta(entries: readonly DirectoryMetaInput[]): Map<string, DirectoryMeta> {
  const meta = new Map<string, DirectoryMeta>();
  const indexes = entries
    .filter((entry) => entry.isIndex && entry.slug !== '')
    .sort((a, b) => compareCodeUnit(a.slug, b.slug));
  for (const { slug, title, sidebar } of indexes) {
    // First writer wins on a duplicate slug (two index basenames in one
    // directory); the sort above makes "first" deterministic.
    if (meta.has(slug)) continue;
    const label = sidebar?.label ?? title;
    meta.set(slug, {
      ...(label ? { label } : {}),
      ...(typeof sidebar?.order === 'number' ? { order: sidebar.order } : {}),
      indexHref: routeOfSlug(slug),
    });
  }
  return meta;
}

/**
 * The label prefix of a sidebar group another middleware fills after shaping
 * (`openApiSidebarGroup` in `openapi/adapters.ts`). Such a group is never pruned.
 */
export const PLACEHOLDER_GROUP_PREFIX = 'Symbol(dk-openapi:';

/** Options for {@link shapeSidebar}. */
export interface ShapeSidebarOptions {
  /** The site `base` (`/doc-kitty`), stripped from hrefs before matching. Default: none. */
  base?: string;
  /**
   * Directories whose index page exists but is not published (a draft index
   * filtered out of the build). Their group still falls back to the humanised
   * directory name, but no warning is raised: the author did supply a title.
   * When any are given, a group left with no entries is dropped.
   */
  unpublishedDirs?: Iterable<string>;
  /**
   * The label of a group's index entry when it repeats the group label (#161).
   * Default: {@link INDEX_ENTRY_LABEL}. Resolve it per page with {@link resolveIndexLabel}.
   */
  indexLabel?: string;
  /**
   * Start every generated group closed (`collapsed: true`), nested ones too. Starlight
   * opens a group holding the current page by itself. Default: false (today's tree).
   */
  collapse?: boolean;
  /**
   * Mark what the custom sidebar renderer needs: a group's index link gets
   * `attrs['data-dk-group-index']`, and a group gets `dkDir`, the directory it represents.
   * Off by default, because `attrs` reach the HTML.
   */
  annotate?: boolean;
  /**
   * The hubs over their sidebar child cap (#341), by folder. Such a hub's group
   * shows its index link and one capped entry instead of its children. Absent or
   * empty: nothing is capped and the tree is shaped exactly as before.
   */
  hubCaps?: HubCapMap;
  /** The capped entry's label for a child count. Default: {@link resolveCappedLabel} with no option. */
  cappedLabel?: (count: number) => string;
  /** Base-free slug of the page being rendered (`missions/alpha`); marks the capped entry current below its hub. */
  currentSlug?: string;
}

/**
 * The capped entry of a hub (#341): a plain Starlight link to the hub that stands
 * for its children. `dkCappedHub` names the hub folder. It is not an attribute, so
 * it never reaches the HTML; pagination, relabelling and icons skip links that
 * carry it, because it shares its href with the hub's index link.
 */
export type CappedEntry = SidebarLink & { dkCappedHub: string };

/** Is this entry a hub's capped entry? */
export function isCappedEntry(entry: SidebarEntry): entry is CappedEntry {
  return entry.type === 'link' && typeof (entry as Partial<CappedEntry>).dkCappedHub === 'string';
}

/** The result of {@link shapeSidebar}. */
export interface ShapedSidebar {
  sidebar: SidebarEntry[];
  /** One message per group labelled by fallback, in tree order. */
  warnings: string[];
}

/**
 * Turn a sidebar href into a base-free route slug, or `undefined` for an
 * external link. `'/doc-kitty/rhetoric/book-one/'` with base `/doc-kitty` →
 * `'rhetoric/book-one'`.
 */
function slugOfHref(href: string, base: string): string | undefined {
  if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(href)) return undefined;
  let pathname = href.replace(/[?#].*$/, '');
  if (base && (pathname === base || pathname.startsWith(`${base}/`))) {
    pathname = pathname.slice(base.length);
  }
  return pathname.replace(/^\/+|\/+$/g, '');
}

/** `'a/b/c'` → `'a/b'`; a single segment → `''` (the docs root). */
function parentDir(dir: string): string {
  const cut = dir.lastIndexOf('/');
  return cut === -1 ? '' : dir.slice(0, cut);
}

/** Longest common path-segment prefix of the given directory paths. */
function commonDir(dirs: readonly string[]): string | undefined {
  if (dirs.length === 0) return undefined;
  let prefix = dirs[0]!.split('/');
  for (const dir of dirs.slice(1)) {
    const parts = dir.split('/');
    let i = 0;
    while (i < prefix.length && i < parts.length && prefix[i] === parts[i]) i += 1;
    prefix = prefix.slice(0, i);
  }
  return prefix.join('/');
}

/** `book-one` → `Book one`: a readable form of a directory name (FR-023). */
export { humaniseDirectoryName };

/** The sidebar label of a group's index entry when its own label repeats the group's (#112). */
export const INDEX_ENTRY_LABEL = 'Overview';

/** The Starlight UI-string key the label is translated through (#161). */
export const INDEX_LABEL_KEY = 'dockitty.sidebar.indexLabel';

/**
 * The index-entry label for one page: the `sidebar.indexLabel` option, else the
 * locale's translation of {@link INDEX_LABEL_KEY}, else {@link INDEX_ENTRY_LABEL}.
 * `translate` is Starlight's `locals.t`; i18next echoes the key back for a
 * missing string, which counts as no translation.
 */
export function resolveIndexLabel(option?: string, translate?: (key: string) => unknown): string {
  if (option) return option;
  const translated = translate?.(INDEX_LABEL_KEY);
  return typeof translated === 'string' && translated !== '' && translated !== INDEX_LABEL_KEY
    ? translated
    : INDEX_ENTRY_LABEL;
}

/** Normalise an Astro `base` to `''` or `/prefix` (no trailing slash). */
function normaliseBase(base: string | undefined): string {
  return ('/' + (base ?? '') + '/').replace(/\/{2,}/g, '/').replace(/\/$/, '');
}

/**
 * The attribute that marks a group's index link. `shapeSidebar` puts it on a generated
 * group's index when the renderer asks (`annotate`), and a sidebar the consumer wrote
 * may carry it on a group's first link (ADR-0091). The renderer reads it and never
 * writes it out.
 */
export const GROUP_INDEX_ATTR = 'data-dk-group-index';

/**
 * Shape a resolved sidebar tree (T020).
 *
 * For every group that corresponds to a directory:
 *   - **label** (nested groups only): the index page's label; else the humanised
 *     directory name plus a warning. Top-level labels come from `sections.yaml`
 *     and are left alone, as is the top-level order.
 *   - **index first**: the directory's own index link moves to position 0 (FR-021).
 *   - **children order**: links first, in the order Starlight gave them (it has
 *     already applied each page's `sidebar.order`), then subgroups — those with a
 *     declared order ascending, then the rest by label with the shared code-unit
 *     comparator (FR-020). Pages before subsections is the one deliberate
 *     difference from Starlight, which interleaves the two by slug.
 *   - **one-page folder** (nested groups only): a group whose only entry is its
 *     directory's index is replaced by that link, which keeps the folder's
 *     place among its parent's subgroups (#112).
 *   - **index label**: an index entry first in its group whose label equals the
 *     group label reads {@link INDEX_ENTRY_LABEL}, unless another entry in the
 *     group already does (#112).
 *
 * A group's directory is read from its DIRECT children's hrefs, never from its
 * label: a non-index link lives in the group's directory, an index link IS the
 * group's directory, and a subgroup's directory is one level below it. The
 * longest common segment prefix of those answers is the group's directory. A
 * group with no internal link anywhere beneath it is not a directory and is
 * passed through.
 *
 * The input is not mutated; every other field (`collapsed`, `badge`, `attrs`,
 * `isCurrent`) is carried over. Shaping a shaped tree returns an equal tree.
 */
export function shapeSidebar(
  entries: readonly SidebarEntry[],
  meta: DirectoryMetaMap,
  options: ShapeSidebarOptions = {},
): ShapedSidebar {
  const base = normaliseBase(options.base);
  const unpublished = new Set(options.unpublishedDirs ?? []);
  const warnings: string[] = [];
  const indexLabel = options.indexLabel ?? INDEX_ENTRY_LABEL;
  const collapse = options.collapse === true;
  const annotate = options.annotate === true;
  const hubCaps: HubCapMap = options.hubCaps ?? new Map();
  const cappedLabel = options.cappedLabel ?? ((count: number) => resolveCappedLabel(count));
  const currentSlug = options.currentSlug;

  interface Shaped {
    entry: SidebarEntry;
    /** The directory this entry sits in (link) or represents (group). */
    dir: string | undefined;
    /** A one-page folder group replaced by its index link: it still represents `dir`. */
    collapsed?: boolean;
  }

  // Draft publication (FR-015): with drafts unpublished, a group whose pages
  // were all drafts arrives here with no entries. An empty group is a label
  // that opens onto nothing, so it is dropped, and so is a parent it leaves
  // empty. Only done when some page is unpublished, so a build that publishes
  // everything is shaped exactly as before. A generated placeholder group (the
  // OpenAPI version groups) is empty here by design: a later middleware fills it.
  const keep = ({ entry }: Shaped): boolean =>
    unpublished.size === 0 ||
    entry.type !== 'group' ||
    entry.entries.length > 0 ||
    entry.label.startsWith(PLACEHOLDER_GROUP_PREFIX);

  const shapeEntry = (entry: SidebarEntry, depth: number): Shaped => {
    if (entry.type === 'link') {
      const slug = slugOfHref(entry.href, base);
      const dir = slug === undefined ? undefined : meta.has(slug) ? slug : parentDir(slug);
      return { entry: { ...entry }, dir };
    }

    const children = entry.entries.map((child) => shapeEntry(child, depth + 1)).filter(keep);
    // In a nested group, a link to folder D's index is this group's own index
    // only when the group's other entries sit in D (the same folder rule as
    // `isIndex` below, read from the hrefs, so a label from sections.yaml,
    // frontmatter or i18n does not matter). Otherwise it is a one-page folder
    // collapsed by an earlier pass, one level down, and must not pull the
    // group's directory into D (which would collapse the group into its child).
    // With no other entry to compare, only the group's label can say: Starlight's
    // directory name, or the label shaping gave it.
    const ownIndex = (self: Shaped, dir: string): boolean => {
      if (depth === 0) return true;
      const others = children.filter((c) => c !== self && c.dir !== undefined);
      if (others.length > 0) return others.some((c) => c.dir === dir || c.dir!.startsWith(`${dir}/`));
      return entry.label === dir.slice(dir.lastIndexOf('/') + 1) || entry.label === meta.get(dir)?.label;
    };
    for (const c of children) {
      if (c.entry.type === 'link' && c.dir !== undefined && meta.has(c.dir) && !ownIndex(c, c.dir)) c.collapsed = true;
    }
    const candidates = children.flatMap(({ entry: child, dir, collapsed }) =>
      dir === undefined ? [] : [child.type === 'group' || collapsed ? parentDir(dir) : dir],
    );
    const dir = commonDir(candidates);
    if (dir === undefined || dir === '') {
      // Not a directory (or the docs root itself): keep the author's order.
      return {
        entry: { ...entry, ...(collapse ? { collapsed: true } : {}), entries: children.map((c) => c.entry) },
        dir: undefined,
      };
    }

    // A link to a sub-folder's own index, sitting in this group, is a one-page
    // folder already collapsed (by an earlier pass): it keeps its folder place.
    for (const c of children) {
      if (c.entry.type === 'link' && c.dir !== undefined && c.dir !== dir && meta.has(c.dir)) {
        c.collapsed = true;
      }
    }

    const dirMeta = meta.get(dir);
    const indexSlug = dirMeta?.indexHref === undefined ? undefined : slugOfHref(dirMeta.indexHref, '');
    const isLink = (c: Shaped): c is Shaped & { entry: SidebarLink } => c.entry.type === 'link';
    const isIndex = (c: Shaped): boolean =>
      isLink(c) && indexSlug !== undefined && slugOfHref(c.entry.href, base) === indexSlug;

    // A collapsed one-page folder is a link, but it keeps its folder's place
    // among the subgroups, so `sidebar.order` on index pages still orders it.
    const links = children.filter((c) => isLink(c) && !c.collapsed);
    const groups = children
      .filter((c) => c.entry.type === 'group' || c.collapsed)
      .sort((a, b) => {
        const [orderA, orderB] = [meta.get(a.dir ?? '')?.order, meta.get(b.dir ?? '')?.order];
        if (orderA !== orderB) {
          if (orderA === undefined) return 1;
          if (orderB === undefined) return -1;
          return orderA < orderB ? -1 : 1;
        }
        // Label, then directory: a TOTAL order, so equal labels cannot fall back
        // to input order and two builds cannot disagree.
        return (
          compareCodeUnit(a.entry.label, b.entry.label) || compareCodeUnit(a.dir ?? '', b.dir ?? '')
        );
      });
    let ordered = [...links.filter(isIndex), ...links.filter((c) => !isIndex(c)), ...groups];

    // The sidebar child cap (#341): a hub over its cap keeps its index link and
    // one entry to the hub, which is current on any page below the hub. A group
    // whose index is not in the tree has nowhere to link and is left as it is.
    const hubCap = hubCaps.get(dir);
    const hubIndex = hubCap ? ordered.find(isIndex) : undefined;
    if (hubCap && hubIndex && hubIndex.entry.type === 'link') {
      const entry: CappedEntry = {
        type: 'link',
        label: cappedLabel(hubCap.count),
        href: hubIndex.entry.href,
        isCurrent: currentSlug !== undefined && currentSlug.startsWith(`${dir}/`),
        badge: undefined,
        attrs: {},
        dkCappedHub: dir,
      };
      ordered = [hubIndex, { entry, dir }];
    }

    let label = entry.label;
    if (depth > 0) {
      if (dirMeta?.label) {
        label = dirMeta.label;
      } else {
        label = humaniseDirectoryName(dir.slice(dir.lastIndexOf('/') + 1));
        if (!unpublished.has(dir)) {
          warnings.push(
            `sidebar group "${dir}" has no index page with a title; it is labelled ` +
              `"${label}" from the directory name. Add an index page to "${dir}/" to title it.`,
          );
        }
      }
    }

    // A nested folder whose only page is its index opens onto the same name
    // again (`hr > hr`), so it is shown as that link (#112). Top-level groups
    // are sections from `sections.yaml` and always stay groups.
    const only = ordered.length === 1 ? ordered[0]! : undefined;
    if (depth > 0 && only && isIndex(only)) {
      return { entry: only.entry, dir, collapsed: true };
    }

    // The index entry first in a group would repeat the heading above it
    // ("Guides > Guides"), so it reads the resolved index label ("Overview" by default), unless another entry in the
    // group already does (#112). Pagination keeps the page title.
    const first = ordered[0];
    if (
      first &&
      isIndex(first) &&
      first.entry.label === label &&
      !ordered.some((c) => c.entry.type === 'link' && c.entry.label === indexLabel)
    ) {
      ordered[0] = { ...first, entry: { ...first.entry, label: indexLabel } };
    }

    // The renderer finds a group's index link by this marker, and its icon by `dkDir`.
    // The index link stays in `entries`: pagination flattens the sidebar (R7).
    const entries = ordered.map((c) =>
      // The capped entry shares the index link's href but is not the group's index.
      annotate && isIndex(c) && c.entry.type === 'link' && !isCappedEntry(c.entry)
        ? { ...c.entry, attrs: { ...c.entry.attrs, [GROUP_INDEX_ATTR]: '' } }
        : c.entry,
    );
    return {
      entry: {
        ...entry,
        label,
        ...(collapse ? { collapsed: true } : {}),
        ...(annotate ? { dkDir: dir } : {}),
        entries,
      },
      dir,
    };
  };

  return {
    sidebar: entries
      .map((entry) => shapeEntry(entry, 0))
      .filter(keep)
      .map(({ entry }) => entry),
    warnings,
  };
}

/** The used icons, in the shape of `virtual:doc-kitty/sidebar-icons`. */
export interface SidebarIconMaps {
  links: ReadonlyMap<string, { svg: string; fa: boolean }>;
  groups: ReadonlyMap<string, { svg: string; fa: boolean }>;
}

/**
 * Set `dkIcon` on a shaped sidebar (WP07, FR-026): a group by the directory it
 * represents, any other link by its slug. A group's own index link takes none: the
 * group shows that icon, and on the plain path "Overview" would repeat it right below.
 * A one-page folder shown as a link is not marked as an index, so it keeps its icon.
 * The input is not mutated, and with no icons it comes back as is.
 */
export function decorateSidebarIcons(
  entries: SidebarEntry[],
  { links, groups }: SidebarIconMaps,
  basePath?: string,
): SidebarEntry[] {
  if (links.size === 0 && groups.size === 0) return entries;
  const base = normaliseBase(basePath);
  const withIcon = (entry: SidebarEntry, icon: { svg: string; fa: boolean } | undefined): SidebarEntry =>
    icon ? ({ ...entry, dkIcon: icon.svg, ...(icon.fa ? { dkIconFa: true } : {}) } as unknown as SidebarEntry) : entry;
  const decorate = (entry: SidebarEntry): SidebarEntry => {
    if (entry.type === 'group') {
      const { dkDir } = entry as SidebarEntry & { dkDir?: string };
      return withIcon({ ...entry, entries: entry.entries.map(decorate) }, dkDir === undefined ? undefined : groups.get(dkDir));
    }
    if (GROUP_INDEX_ATTR in entry.attrs || isCappedEntry(entry)) return entry;
    const slug = slugOfHref(entry.href, base);
    return withIcon(entry, slug === undefined ? undefined : links.get(slug));
  };
  return entries.map(decorate);
}

/**
 * Drop a near-empty table of contents (T021, FR-011). Starlight's first item is
 * always the page-title "Overview" link to `#_top`; when that is the only item
 * and it has no children the rail would hold a single link, so the page renders
 * without one. Anything else is returned unchanged (same reference).
 */
export function shapeToc(toc: RouteToc): RouteToc {
  if (!toc) return undefined;
  const { items } = toc;
  if (items.length === 0) return undefined;
  if (items.length === 1 && items[0]!.children.length === 0) return undefined;
  return toc;
}

/** Every page link of a sidebar tree in reading order; a hub's capped entry (#341) is not a page link. */
function flattenLinks(entries: readonly SidebarEntry[]): SidebarLink[] {
  return entries.flatMap((entry) =>
    entry.type === 'group' ? flattenLinks(entry.entries) : isCappedEntry(entry) ? [] : [entry],
  );
}

/**
 * The tree prev/next are derived from when hubs are capped (#341): a copy of the
 * shaped tree in which each capped entry is replaced by its hub's children, in the
 * hub's listing order, with the page being rendered marked current. With nothing
 * capped the shaped tree itself is returned.
 *
 * A child's href is built from the capped entry's own href, which is the hub index
 * link's: its prefix (the site `base`) and its trailing-slash form are kept, and the
 * hub folder is swapped for the child's slug (`/site/missions/` → `/site/missions/m-1/`).
 * That holds for Starlight's directory-format routes, the only form the toolkit
 * builds (every page is served at `<slug>/`). A pre-hidden child is in no tree, so
 * its href cannot be read from one.
 */
export function expandCappedGroups(
  shaped: SidebarEntry[],
  hubCaps: HubCapMap,
  currentSlug: string,
): SidebarEntry[] {
  if (hubCaps.size === 0) return shaped;
  const expand = (entries: readonly SidebarEntry[]): SidebarEntry[] =>
    entries.flatMap((entry): SidebarEntry[] => {
      if (entry.type === 'group') return [{ ...entry, entries: expand(entry.entries) }];
      const hub = isCappedEntry(entry) ? hubCaps.get(entry.dkCappedHub) : undefined;
      if (!isCappedEntry(entry) || hub === undefined) return [entry];
      const dir = entry.dkCappedHub;
      const slash = entry.href.endsWith('/') ? '/' : '';
      // Only a directory-format href (`<base>/<dir>/`) can be extended to the children.
      if (!entry.href.endsWith(`/${dir}${slash}`)) return [entry];
      const prefix = entry.href.slice(0, entry.href.length - dir.length - slash.length);
      return hub.children.map(({ slug, label }) => ({
        type: 'link',
        label,
        href: `${prefix}${slug}${slash}`,
        isCurrent: slug === currentSlug,
        badge: undefined,
        attrs: {},
      }));
    });
  return expand(shaped);
}

/**
 * How one side of prev/next follows the sidebar: `true` takes the sidebar neighbour,
 * a string takes it under that label (Starlight's label-only override), `false`
 * keeps what the author set or switched off.
 */
export type PaginationFollow = boolean | string;

/**
 * Read one `prev`/`next` frontmatter value as a {@link PaginationFollow}. Unset
 * follows the sidebar. A string, or an object with a `label` and no `link`, is a
 * label-only override: Starlight keeps the sidebar neighbour and renames it. An
 * object with a `link`, or `false`, is the author's. With prev/next switched off
 * site-wide (`enabled` false) nothing follows. The one place this is decided
 * (#341, WP04 review F1).
 */
export function paginationFollow(side: unknown, enabled: boolean): PaginationFollow {
  if (!enabled) return false;
  if (side === undefined) return true;
  if (typeof side === 'string') return side;
  if (side !== null && typeof side === 'object' && !('link' in side) && typeof (side as { label?: unknown }).label === 'string') {
    return (side as { label: string }).label;
  }
  return false;
}

/**
 * Re-derive prev/next after the sidebar has been reordered.
 *
 * Starlight resolves pagination from the sidebar before route middleware runs,
 * so without this the "Next" link would follow the old order while the sidebar
 * shows the new one. A side is re-derived only when it still follows the
 * sidebar: either it points at the page's neighbour in the ORIGINAL order (a
 * custom label from `prev: "…"` front matter is kept), or it is empty because
 * the page was first/last there and `followsSidebar` says the author did not
 * switch it off. A side the author pointed elsewhere (`prev: { link }`) or
 * disabled (`prev: false`, or site-wide `pagination: false`) is left alone.
 */
export function shapePagination(
  original: readonly SidebarEntry[],
  shaped: readonly SidebarEntry[],
  pagination: RoutePagination,
  followsSidebar: { prev: PaginationFollow; next: PaginationFollow },
): RoutePagination {
  const before = flattenLinks(original);
  // Shaping may relabel a section index "Overview" (#112); prev/next name the
  // page, so a shaped link takes its label from the original tree.
  const titleOf = new Map(before.map((link) => [link.href, link.label]));
  const after = flattenLinks(shaped).map((link) => {
    const title = titleOf.get(link.href);
    return title === undefined || title === link.label ? link : { ...link, label: title };
  });
  const at = before.findIndex((link) => link.isCurrent);
  const to = after.findIndex((link) => link.isCurrent);
  if (to === -1) return pagination;
  if (at === -1) {
    // Only the expanded tree holds the page: a capped hub's child that its producer
    // hid from Starlight's tree (#341). Each side still following the sidebar takes
    // its neighbour in the hub order; a side the author set or switched off stays.
    // A label-only override takes the neighbour under its label: Starlight could not
    // apply it, because the page is in none of its sidebar.
    const take = (follows: PaginationFollow, current: SidebarLink | undefined, neighbour: SidebarLink | undefined) =>
      follows === false || current !== undefined
        ? current
        : typeof follows === 'string' && neighbour
          ? { ...neighbour, label: follows }
          : neighbour;
    const prev = take(followsSidebar.prev, pagination.prev, after[to - 1]);
    const next = take(followsSidebar.next, pagination.next, after[to + 1]);
    return prev === pagination.prev && next === pagination.next ? pagination : { prev, next };
  }

  const side = (
    current: SidebarLink | undefined,
    was: SidebarLink | undefined,
    now: SidebarLink | undefined,
    follows: boolean,
  ): SidebarLink | undefined => {
    if (current === undefined) return follows && was === undefined ? now : current;
    if (was === undefined || current.href !== was.href) return current;
    if (now === undefined) return undefined;
    return current.label === was.label ? now : { ...now, label: current.label };
  };

  // A listed page's label-only override is already on Starlight's link; the href rule
  // above carries it over, so here only an unset side (`true`) follows a gap.
  return {
    prev: side(pagination.prev, before[at - 1], after[to - 1], followsSidebar.prev === true),
    next: side(pagination.next, before[at + 1], after[to + 1], followsSidebar.next === true),
  };
}

/**
 * prev/next in hub order after a LATER route middleware rebuilt them from the shaped
 * sidebar (#341). The OpenAPI renderer's middleware does that on every page: it walks
 * the capped entry as if it were a page, so every child of a capped hub would get the
 * capped entry's neighbours. This re-derives each side that still follows the
 * sidebar from `sidebar` (the tree that middleware left, with its own groups filled)
 * with the capped groups expanded in hub order; a side the author pointed elsewhere
 * or switched off (`false`) is kept. A side given as a string is Starlight's
 * label-only override (`next: "Read on"`): it still follows the sidebar, under that
 * label. A page below a capped hub that the hub does not list (a draft in a
 * drafts-on build) is in no expanded tree; it takes `ownPagination`, what the
 * route-shaping middleware gave it, as it would on a site without that renderer.
 * With no capped hub, or a page that is in neither tree, the pagination is returned
 * unchanged (same reference).
 */
export function hubOrderPagination(
  sidebar: SidebarEntry[],
  hubCaps: HubCapMap,
  currentSlug: string,
  pagination: RoutePagination,
  followsSidebar: { prev: PaginationFollow; next: PaginationFollow },
  ownPagination?: RoutePagination,
): RoutePagination {
  if (hubCaps.size === 0) return pagination;
  const links = flattenLinks(expandCappedGroups(sidebar, hubCaps, currentSlug));
  const at = links.findIndex((link) => link.isCurrent);
  if (at === -1) {
    const belowCappedHub = [...hubCaps.keys()].some((dir) => currentSlug.startsWith(`${dir}/`));
    return belowCappedHub && ownPagination ? ownPagination : pagination;
  }
  const side = (follows: PaginationFollow, current: SidebarLink | undefined, neighbour: SidebarLink | undefined) => {
    if (follows === false) return current;
    return typeof follows === 'string' && neighbour ? { ...neighbour, label: follows } : neighbour;
  };
  const prev = side(followsSidebar.prev, pagination.prev, links[at - 1]);
  const next = side(followsSidebar.next, pagination.next, links[at + 1]);
  return prev === pagination.prev && next === pagination.next ? pagination : { prev, next };
}

/** A link label that shaping changed: what the shaped sidebar shows, and the page title. */
export interface Relabelled {
  shaped: string;
  original: string;
}

/**
 * The links whose label shaping changed (a section index shown as "Overview"),
 * keyed by href. Another route middleware that rebuilds prev/next from the shaped
 * sidebar (the OpenAPI renderer's does) hands these back to
 * {@link restorePaginationTitles}.
 */
export function relabelledLinks(
  original: readonly SidebarEntry[],
  shaped: readonly SidebarEntry[],
): Map<string, Relabelled> {
  const titles = new Map(flattenLinks(original).map((link) => [link.href, link.label]));
  const out = new Map<string, Relabelled>();
  for (const link of flattenLinks(shaped)) {
    const title = titles.get(link.href);
    if (title !== undefined && title !== link.label) out.set(link.href, { shaped: link.label, original: title });
  }
  return out;
}

/**
 * Give prev/next the page title again where they carry the label shaping gave
 * the sidebar. A label the author set (`prev: "…"`) differs from the shaped one
 * and is kept. Unchanged (same reference) when nothing needs restoring.
 */
export function restorePaginationTitles(
  pagination: RoutePagination,
  relabelled: ReadonlyMap<string, Relabelled>,
): RoutePagination {
  const fix = (link: SidebarLink | undefined): SidebarLink | undefined => {
    const hit = link && relabelled.get(link.href);
    return link && hit && link.label === hit.shaped ? { ...link, label: hit.original } : link;
  };
  const prev = fix(pagination.prev);
  const next = fix(pagination.next);
  return prev === pagination.prev && next === pagination.next ? pagination : { prev, next };
}

// The warning sink lives in `build-state.ts`, the one `Symbol.for` channel; re-exported
// so the middleware and existing importers keep their path (C-004).
export { shapingWarningSink } from './build-state.js';

/**
 * Inline script that brings the current sidebar entry into view (T023, FR-022;
 * before first paint since FR-004, ADR-0063, #203).
 *
 * Measured on the example site: on a deep page the `aria-current` entry sat at
 * y=1621 with the sidebar at scroll position 0. The script ships from the
 * `Sidebar` carrier (`components/Sidebar.astro`), as a classic inline script
 * placed right AFTER Starlight's own sidebar. The parser runs it as soon as it
 * reaches it, before the sidebar is first painted, so a reader never sees the
 * pane at the top and then jump. That placement also orders it after
 * everything it depends on: the pane, the current entry, and Starlight's
 * in-session scroll restore, an inline script at the end of
 * `<sl-sidebar-state-persist>` inside the same sidebar. So it runs at once,
 * with no `DOMContentLoaded` wait (in the body `readyState` is still
 * `'loading'`), and acts only when the entry is outside the visible part of
 * the pane, so it never fights a restored position.
 *
 * It sets the pane's own `scrollTop` rather than calling `scrollIntoView`, which
 * would also scroll the document. Only the fixed sidebar pane scrolls, so the
 * reading column does not move (NFR-005). Below Starlight's desktop breakpoint
 * the same pane is the mobile menu. Since Starlight 0.42 that menu is a popover
 * (#144): closed, the pane is `display: none` and cannot scroll, so the script
 * also listens for the pane's `toggle` event and reveals the entry again each
 * time the menu opens.
 *
 * A raw string for the same reason as `toc-rail/pre-paint`: it ships as a
 * classic inline script and tests execute it against a stub document.
 */
export const REVEAL_CURRENT_SCRIPT: string =
  "(function(){function m(p){try{var c=p.querySelector('[aria-current=\"page\"]');if(!c)return;" +
  'if(c.getClientRects().length===0)return;' +
  'var a=p.getBoundingClientRect(),b=c.getBoundingClientRect();' +
  'if(b.top>=a.top&&b.bottom<=a.bottom)return;' +
  'p.scrollTop+=b.top-a.top-(a.height-b.height)/2;}catch(e){}}' +
  "try{var p=document.getElementById('starlight__sidebar');if(!p)return;m(p);" +
  "p.addEventListener('toggle',function(e){if(e.newState==='open')m(p);});}catch(e){}})();";
