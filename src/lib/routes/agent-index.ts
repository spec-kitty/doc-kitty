/**
 * `agentIndexRoute` — the machine-readable map of the corpus at
 * `/api/index.json`. One JSON document listing every agent-discoverable page
 * with its metadata and a pointer to its per-page source.
 *
 * Mount as `src/pages/api/index.json.ts`:
 *
 *   import { agentIndexRoute } from '@open-kitty/doc-toolkit/routes';
 *   export const GET = agentIndexRoute({ title: 'My Docs' });
 */
import process from 'node:process';
import type { APIRoute } from 'astro';
import type { AgentIndex, AgentRecordEntry, AgentRecordLinks, IndexLinks, SectionRecord } from '../contract.js';
import type { AudienceEntry, ResolvedRelated } from '../metadata.js';
import { DEFAULT_AGENT_PRIORITY, rankForAgents, resolveRelated, sectionOf, toAgentRecord } from '../metadata.js';
import { resolveSectionRegistry, sectionOrder, sectionFeeds, feedsSurface } from '../sections.js';
import { routeOfSlug } from '../vocabulary-core.mjs';
import {
  absolute,
  buildIdForBuild,
  docsRoot,
  MCP_BUILD_FROM_SOURCE_URL,
  mcpLaunchUsage,
  openApiStampConfig,
  pagedHubListing,
  readHubData,
} from './shared.js';
import { checkedPageSize, HUB_PAGINATION_KEYS, resolveHubString, type HubCap, type HubListingPage } from '../child-cap.js';
import { buildDocsIndex, collectDocEntries } from '../docs-index.js';
import { servedSurfaces } from '../served-surfaces.js';
import { DK_OPENAPI_ENV } from '../internal-env.mjs';
import { readPublication } from '../openapi/publication.js';
import type { OpenApiPublication, OpenApiPublicationVersion } from '../openapi/publication.js';
import type { Operation } from '../openapi/operations.mjs';
import { flattenText } from '../openapi/summary.mjs';
import { withBase } from '../with-base.js';
import { TOM_ANNEX_LABEL } from '../tom-annex/core.mjs';

export interface AgentIndexRouteOptions {
  title: string;
  /** Bump when the emitted shape changes so consumers can branch on it. */
  version?: string;
  /**
   * Which optional site-owned surfaces to link from `_links` (#103). `pages`,
   * `rss`, `bibliography` and `scenarios` default to what the site serves,
   * detected from its routes at their standard paths (FR-002), so a surface the
   * site does not mount is not named. A value here wins: pass `true` for a
   * surface at a non-standard path. `llms` and `sitemap` have no option: they
   * follow detection alone (`sitemap` also needs `site`). Outside the
   * integration, where detection has not run, every link defaults to on.
   */
  links?: AgentIndexLinks;
  /**
   * Where this route is mounted, as a site-absolute path. Used for the index's
   * own `self` link. Default `/api/index.json`; set it if you mount the route
   * elsewhere, or `self` would dangle. Pass the same path, relative to `dist`
   * (without the site base), to `assert-build-artifacts --index-path`; without the flag the gate
   * reads `api/index.json` and fails (it does not skip) on any other path.
   */
  indexPath?: string;
}

export interface AgentIndexLinks {
  /** Per-page JSON at `/api/pages/<slug>.json`: gates each record's `self` link. */
  pages?: boolean;
  rss?: boolean;
  bibliography?: boolean;
  scenarios?: boolean;
  /**
   * The MCP wiring pointer (FR-009). Unlike the siblings here this defaults to
   * OFF: it advertises the Doc-Kitty MCP server, so it is opt-in until a
   * site deliberately wires the server into its agent story. When true, the
   * index carries `_links.mcp` — `{ href, title, usage }`, where `href`
   * points at the build-from-source instructions while the package is
   * unpublished (#307; publishing is #408), `title` says so, and `usage` is
   * the launch command with this site's base URL substituted — and
   * `llms.txt` shows the matching one-liner when the site also passes
   * `links: { mcp: true }` to `llmsTxtRoute`.
   */
  mcp?: boolean;
}

/**
 * The base record of one OpenAPI spec version, shared by the index record and
 * the page payload (mission openapi-second-slice-01M6WXJ4, WP03;
 * contracts/synthetic-entry.md, research R10): every `AgentRecordEntry` field
 * the two projections share, plus the OpenAPI-only `released`, `rawDocumentUrl`
 * and `sha256`. `slug` is `<section>/<label>`; the section/type/kind/status/tags
 * vocabulary is R10's, chosen so the records satisfy the MCP corpus shape
 * guards with values already in the vocabulary (a `draft` status would trip
 * publication filters and drop the entry — unreleased is stated by `released`).
 */
export interface OpenApiVersionRecord {
  slug: string;
  route: string;
  section: string;
  title: string;
  description: string;
  type: 'Reference';
  doc_status: 'active';
  kind: 'Reference';
  tags: string[];
  priority: number;
  updated: null;
  /** Whether the version is released (the option's `released` flag). */
  released: boolean;
  /** The raw document's site-absolute, base-aware PATH (`withBase(rawRoute)`). */
  rawDocumentUrl: string;
  /** sha256 of the published raw document bytes, 64 lowercase hex. */
  sha256: string;
}

/**
 * Project one publication version into the shared record. Spec-derived text
 * (title, apiVersion) is flattened (FR-028: no field spans lines); the label,
 * the section and the digest are toolkit-produced and stay raw. `title` is
 * `<info.title> <label>` plus ` (unreleased)` when the version is not released.
 */
export function toOpenApiVersionRecord(
  publication: OpenApiPublication,
  version: OpenApiPublicationVersion,
): OpenApiVersionRecord {
  const slug = `${publication.section}/${version.label}`;
  return {
    slug,
    route: routeOfSlug(slug),
    section: sectionOf(slug),
    title: `${flattenText(version.title)} ${version.label}${version.released ? '' : ' (unreleased)'}`,
    description: `OpenAPI ${flattenText(version.apiVersion)} contract, ${version.operations.length} operations`,
    type: 'Reference',
    doc_status: 'active',
    kind: 'Reference',
    tags: ['openapi'],
    priority: DEFAULT_AGENT_PRIORITY,
    updated: null,
    released: version.released,
    rawDocumentUrl: withBase(version.rawRoute),
    sha256: version.sha256,
  };
}

/**
 * The page payload's `keywords` (R10): the operation summaries — falling back
 * to the operationId — flattened (FR-028), empties skipped, unique, sorted.
 * One keyword per operation, never per page. No `escapeMdLink` here: this is
 * a JSON string array a machine reads, not Markdown a renderer might turn
 * into a link — the backslash escaping belongs to the Markdown surfaces
 * (llms.txt) alone.
 */
export function openApiKeywords(operations: readonly Operation[]): string[] {
  const names = operations
    .map((operation) => flattenText(operation.summary ?? operation.operationId ?? ''))
    .filter((keyword) => keyword !== '');
  return [...new Set(names)].sort();
}

/**
 * The synthetic index record: an `AgentRecordEntry` plus the OpenAPI-only
 * fields, appended after the docs records (never ranked among them).
 */
export interface OpenApiRecordEntry extends AgentRecordEntry {
  released: boolean;
  rawDocumentUrl: string;
  sha256: string;
}

/**
 * One listing page of a paged hub (#342), as the agent surfaces describe it: a
 * record in the `AgentRecordEntry` shape (so MCP corpus guards accept it) with
 * `kind: "Listing"`, the hub it lists (`listing_of`), its page number and the
 * hub's page count. Its `section`, `type` and `doc_status` are the hub's own
 * (research R5: navigation, not content, so it is never ranked among the docs).
 */
export interface ListingRecord {
  slug: string;
  route: string;
  section: string;
  title: string;
  description: string;
  type: string | null;
  doc_status: string;
  kind: 'Listing';
  tags: string[];
  priority: number;
  updated: null;
  listing_of: string;
  page: number;
  of: number;
}

/**
 * Project one listing page into its record. The title is the hub title with the
 * page (`dockitty.hub.pagination.title`, English: the agent surfaces are not
 * localised); the description names the slice of the hub's children it lists.
 */
export function toListingRecord(
  page: HubListingPage,
  hub: { title: string; type: string | null; doc_status: string },
  data: Pick<HubCap, 'count' | 'pageSize'>,
): ListingRecord {
  const count = data.count;
  return {
    slug: page.slug,
    route: routeOfSlug(page.slug),
    section: sectionOf(page.hub),
    title: resolveHubString(HUB_PAGINATION_KEYS.title, { title: hub.title, page: page.page }),
    description: `Children ${listingRange(page, data)} of ${count} of the ${hub.title} hub.`,
    type: hub.type,
    doc_status: hub.doc_status,
    kind: 'Listing',
    tags: [],
    priority: DEFAULT_AGENT_PRIORITY,
    updated: null,
    listing_of: page.hub,
    page: page.page,
    of: page.of,
  };
}

/** `51–100`: the 1-based positions of a listing page's children in its hub. */
export function listingRange(page: HubListingPage, data: Pick<HubCap, 'pageSize'>): string {
  // The same page-size rule that cut the listing pages (hubListingPages): the
  // default when unset, a RangeError on a bad value, never a silent guess.
  const first = (page.page - 1) * checkedPageSize(data.pageSize);
  return `${first + 1}–${first + page.children.length}`;
}

/** The synthetic index record of a listing page: an `AgentRecordEntry` plus the listing fields. */
export type ListingRecordEntry = Omit<AgentRecordEntry, keyof ListingRecord> & ListingRecord;

/**
 * The surfaces the index declares, after detection defaults and the caller's
 * `links` overrides: every `_links` builder below gates on this one map.
 */
interface DeclaredSurfaces {
  pages: boolean;
  llms: boolean;
  sitemap: boolean;
  rss: boolean;
  bibliography: boolean;
  scenarios: boolean;
  tomAnnex: boolean;
  subprocessors: boolean;
  subprocessorFeed: boolean;
  mcp: boolean;
}

/**
 * One record's `_links`: the rendered page, the per-page JSON source when the
 * site declares `pages`, and the resolved `related` refs as links. Shared by
 * the docs records and the synthetic OpenAPI records so both emit the same
 * shape.
 */
function recordLinks(
  declared: DeclaredSurfaces,
  url: string,
  source: string,
  related: AgentRecordLinks['related'],
): AgentRecordLinks {
  return {
    ...(declared.pages ? { self: { href: source } } : {}),
    html: { href: url },
    related,
  };
}

/**
 * The index document's own `_links`: every surface the site declares. The
 * content-graph link is always emitted (the integration injects the route on
 * every site, #176); the MCP pointer stays opt-in (FR-009).
 */
function indexLinks(site: URL | undefined, indexPath: string, declared: DeclaredSurfaces): IndexLinks {
  return {
    self: { href: absolute(site, indexPath) },
    ...(declared.llms ? { llms: { href: absolute(site, '/llms.txt') } } : {}),
    ...(declared.sitemap ? { sitemap: { href: absolute(site, '/sitemap-index.xml') } } : {}),
    contentGraph: { href: absolute(site, '/api/content-graph.json') },
    ...(declared.rss ? { rss: { href: absolute(site, '/rss.xml') } } : {}),
    ...(declared.bibliography ? { bibliography: { href: absolute(site, '/api/bibliography.json') } } : {}),
    ...(declared.scenarios ? { scenarios: { href: absolute(site, '/api/scenarios.json') } } : {}),
    // The evidence index (#401) is linked only when the route was injected. It
    // defaults to false: an undetected site must not advertise a file it never built.
    ...(declared.tomAnnex
      ? { tomAnnex: { href: absolute(site, '/api/tom-annex.json'), title: TOM_ANNEX_LABEL } }
      : {}),
    // ADR-0086: served only when the site has a sub-processor catalog.
    ...(declared.subprocessors ? { subprocessors: { href: absolute(site, '/api/subprocessors.json') } } : {}),
    ...(declared.subprocessorFeed ? { subprocessorFeed: { href: absolute(site, '/subprocessors.xml') } } : {}),
    // FR-009: the opt-in MCP wiring pointer. #307: the package is not
    // published (#408), so `href` points at the build-from-source steps
    // rather than an `npm:` name nothing can install, and `title` says so.
    // `usage` is the launch line once built; no `npx`/registry form until
    // the package ships.
    ...(declared.mcp
      ? {
          mcp: {
            href: MCP_BUILD_FROM_SOURCE_URL,
            title: 'Doc-Kitty MCP server (not published yet: build it from source, see href)',
            usage: mcpLaunchUsage(site),
          },
        }
      : {}),
  };
}

export function agentIndexRoute(options: AgentIndexRouteOptions): APIRoute {
  const indexPath = options.indexPath ?? '/api/index.json';
  return async ({ site }) => {
    // Read per request, not in the factory: dev re-detects when routes change, and
    // a value taken in the factory would keep naming the old set.
    const surfaces = servedSurfaces();
    const declared: DeclaredSurfaces = {
      pages: surfaces?.agentPages ?? true,
      llms: surfaces?.llms ?? true,
      sitemap: surfaces?.sitemap ?? true,
      rss: surfaces?.rss ?? true,
      bibliography: surfaces?.bibliography ?? true,
      scenarios: surfaces?.scenarios ?? true,
      tomAnnex: surfaces?.tomAnnex ?? false,
      // Unlike the surfaces above, no catalog means no route, so an index built
      // without detection does not link them.
      subprocessors: surfaces?.subprocessors ?? false,
      subprocessorFeed: surfaces?.subprocessorFeed ?? false,
      mcp: false,
      ...options.links,
    };
    // `withBody`: the build identity hashes every entry's body bytes
    // (FR-008); downstream consumers of the entries ignore the field.
    const all = await collectDocEntries({ withBody: true });
    // The publication read once: the OpenAPI records below and the build
    // identity's spec fold (#257) share it.
    const openapi = readPublication(process.env[DK_OPENAPI_ENV]);
    const buildId = buildIdForBuild(all, openApiStampConfig(openapi));
    // Resolve against the full corpus, not just the discoverable subset, so a
    // `related` ref into a non-discoverable page still resolves (FR-004).
    const index = buildDocsIndex(all);
    // Registry-driven section order when present; else the SECTION_ORDER default
    // inside rankForAgents (issue #18). Resolve the registry from the SAME docs
    // root the content came from so a custom docs directory is honored (#22).
    const registry = resolveSectionRegistry(await docsRoot());
    const order = registry ? sectionOrder(registry) : undefined;
    // Section-level `feeds` filter, composed ON TOP of the per-page
    // `agent.discoverable` gating rankForAgents already applies: a page appears
    // iff its section feeds `agent` AND it is discoverable. A section that OMITS
    // `feeds` feeds all four surfaces (absent = all); an absent registry means
    // `feeds` is undefined → no filtering (byte-compatible). The `related`
    // resolution index above stays the FULL corpus, so a `related` ref INTO a
    // non-agent-fed section still resolves (FR-004) — only the emitted `pages`
    // list is feeds-filtered.
    const feeds = registry ? sectionFeeds(registry) : undefined;
    // FR-003: the section listing, projected from the registry in registry
    // order (already `order`-sorted). A registry-free site emits `[]` rather
    // than failing — the same absent-registry posture the feeds filter applies.
    const sections: SectionRecord[] = (registry ?? []).map((entry) => ({
      id: entry.id,
      label: entry.label,
      order: entry.order,
      ...(entry.purpose !== undefined ? { purpose: entry.purpose } : {}),
    }));
    const ranked = rankForAgents(all, order).filter((entry) =>
      feedsSurface(feeds, sectionOf(entry.slug), 'agent'),
    );
    const pages: AgentRecordEntry[] = ranked.map((entry) => {
      const record = toAgentRecord(entry);
      // Enrich in the route (composes WP01's resolveRelated); toAgentRecord
      // stays pure/single-entry. Typed against the exported ResolvedRelated so
      // the emitted JSON cannot diverge from a declared type (no `as` cast).
      const related: ResolvedRelated[] = record.related.map((ref) => {
        const resolved = resolveRelated(ref, index);
        return {
          ref: resolved.ref,
          title: resolved.title,
          kind: resolved.kind,
          doc_status: resolved.doc_status,
        };
      });
      const audience: AudienceEntry[] = entry.data.audience ?? [];
      const url = absolute(site, record.route);
      const source = absolute(site, record.source);
      const relatedLinks = related.map((r) => ({ href: absolute(site, routeOfSlug(r.ref)), title: r.title }));
      return {
        ...record,
        related,
        audience,
        url,
        source,
        _links: recordLinks(declared, url, source, relatedLinks),
      };
    });

    // #342: one synthetic record per listing page from 2 on of every paged hub,
    // APPENDED after the docs records and before the OpenAPI records, never ranked
    // among the docs (research R5). Gated by the hub's section `agent` feed, like
    // the hub itself. No paged hub (or no hub data) appends nothing, so the index
    // stays byte-identical; the build id above folds the listing in.
    // From the GATED set: a hub the index leaves out (feeds, or its own
    // `agent.discoverable: false`) lists no pages either, as in llms.txt (review cycle 1).
    const hubsBySlug = new Map(ranked.map((entry) => [entry.slug, entry]));
    const hubData = new Map(readHubData());
    for (const page of pagedHubListing()) {
      if (!feedsSurface(feeds, sectionOf(page.hub), 'agent')) continue;
      const hubEntry = hubsBySlug.get(page.hub);
      const data = hubData.get(page.hub);
      if (!hubEntry || !data) continue;
      const record = toListingRecord(page, toAgentRecord(hubEntry), data);
      const url = absolute(site, record.route);
      const source = absolute(site, `/api/pages/${record.slug}.json`);
      const entry: ListingRecordEntry = {
        ...record,
        related: [],
        audience: [],
        url,
        source,
        _links: recordLinks(declared, url, source, []),
      };
      pages.push(entry as unknown as AgentRecordEntry);
    }

    // WP03 (mission openapi-second-slice-01M6WXJ4): one synthetic record per
    // OpenAPI spec version, APPENDED after the docs records — never ranked
    // among them (contracts/synthetic-entry.md). Only the `openapi` option
    // publishes the handoff, so a site without it emits exactly what it did
    // before. The records are not docs entries: the section `feeds` filter and
    // `rankForAgents` never see them. The buildId above folds the specs'
    // (label, released, sha256) through the shared `openApiStampConfig` seam,
    // so index, docs pages and synthetic pages keep agreeing on it.
    if (openapi) {
      for (const version of openapi.versions) {
        const record = toOpenApiVersionRecord(openapi, version);
        const url = absolute(site, record.route);
        const source = absolute(site, `/api/pages/${record.slug}.json`);
        const entry: OpenApiRecordEntry = {
          ...record,
          related: [],
          audience: [],
          url,
          source,
          _links: recordLinks(declared, url, source, []),
        };
        pages.push(entry);
      }
    }

    const body: AgentIndex = {
      title: options.title,
      // Bumped from '1': the `related` array changed shape (raw slugs →
      // resolved objects) and records now carry `audience`, a
      // published-contract change that consumers branch on (DIRECTIVE_018).
      // '2' -> '3': `updated` is now a full UTC instant (YYYY-MM-DDTHH:MM:SSZ),
      // not a date-only slice (FR-024). `buildId`/`sections`/`_links.mcp`
      // (WP01) are additive, so the wire version stays '3'.
      version: options.version ?? '3',
      generatedFrom: 'doc-kitty',
      count: pages.length,
      buildId,
      sections,
      _links: indexLinks(site, indexPath, declared),
      pages,
    };

    return new Response(JSON.stringify(body, null, 2), {
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  };
}
