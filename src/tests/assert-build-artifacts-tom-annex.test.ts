/**
 * The artifact gate's evidence-index checks (WP05 T021, #401): shape, label,
 * the `_links` entry, built evidence pages, and exact agreement with the
 * content graph's `classified-as` edges; and nothing at all on a site with no
 * classified pages. Every negative case is a variant of one good fixture.
 */
import { describe, expect, it } from 'vitest';
import { buildTomAnnex, serializeTomAnnex, TOM_ANNEX_LABEL } from '../lib/tom-annex/core.mjs';
import { tomAnnexProblems } from '../lib/tom-annex/verify.mjs';
import { contentHash, stampAnnex } from '../lib/tom-annex/stamp.mjs';
import { canonical, graph as graphOf, page } from './fixtures/tom-annex/graph.mjs';

const PREFIX = 'https://docs.example.org/docs/';
const SITE = new URL('https://docs.example.org');
const { graph, catalog } = canonical();
// The shipped index always carries the ADR-0087 stamp (WP06, review cycle 4 N3).
const annexText = serializeTomAnnex(
  stampAnnex(buildTomAnnex(graph as never, catalog as never, { site: SITE, base: '/docs/' }), {
    inputs: [{ key: 'docs/a.md', sha256: 'a'.repeat(64) }],
  }),
);
const links = { self: { href: `${PREFIX}api/index.json` }, tomAnnex: { href: `${PREFIX}api/tom-annex.json`, title: TOM_ANNEX_LABEL } };
const everyPageBuilt = () => true;

const catalogIds = catalog.records.map((r) => r.id);
const problems = (over: Record<string, unknown> = {}) =>
  tomAnnexProblems({ graph, indexLinks: links, annexText, pageBuilt: everyPageBuilt, catalogIds, optedIn: true, ...over } as never);

/** A loose view of the parsed index, for editing test variants. */
type AnnexJson = {
  format: string;
  format_version: string;
  label: string;
  scopes: Record<'system' | 'organisation', Array<{ evidence: Array<{ url: string }> }>>;
  uncovered: Array<{ id: string; label: string; nature: string }>;
};

const edited = (edit: (annex: AnnexJson) => void) => {
  const annex = JSON.parse(annexText);
  edit(annex);
  return `${JSON.stringify(annex, null, 2)}\n`;
};

describe('tomAnnexProblems (WP05 T021)', () => {
  it('passes a good build (the positive control every case below varies)', () => {
    expect(problems()).toEqual([]);
  });

  it('requires the file when the graph has classified-as edges', () => {
    expect(problems({ annexText: undefined }).join('\n')).toMatch(/api\/tom-annex\.json.*not built/);
  });

  describe('the opt-in decides, not what happened to be built (operator ruling Q11)', () => {
    const { tomAnnex, ...withoutLink } = links;
    void tomAnnex;
    it('passes a classified site that did not opt in and built neither the file nor the link', () => {
      expect(problems({ optedIn: false, annexText: undefined, indexLinks: withoutLink })).toEqual([]);
    });
    it('fails an opted-in site that built neither (the index silently vanished)', () => {
      const found = problems({ optedIn: true, annexText: undefined, indexLinks: withoutLink }).join('\n');
      expect(found).toMatch(/api\/tom-annex\.json was not built/);
      expect(found).toMatch(/no _links\.tomAnnex/);
    });
    it('fails a site that did not opt in but built the file or the link', () => {
      expect(problems({ optedIn: false }).join('\n')).toMatch(/did not opt in.*tom-annex\.json was built/);
      expect(problems({ optedIn: false }).join('\n')).toMatch(/did not opt in.*_links\.tomAnnex/);
    });
  });

  it('requires the _links.tomAnnex entry', () => {
    const { tomAnnex, ...withoutLink } = links;
    void tomAnnex;
    expect(problems({ indexLinks: withoutLink }).join('\n')).toMatch(/_links\.tomAnnex/);
  });

  it('requires the format, a 1.x version and the exact label', () => {
    expect(problems({ annexText: '{ not json' }).join('\n')).toMatch(/not valid JSON/);
    expect(problems({ annexText: edited((a) => (a.format = 'other')) }).join('\n')).toMatch(/format/);
    expect(problems({ annexText: edited((a) => (a.format_version = '2.0')) }).join('\n')).toMatch(/format_version/);
    expect(problems({ annexText: edited((a) => (a.label = 'TOM annex')) }).join('\n')).toMatch(/label/);
  });

  it('requires every evidence page to be built', () => {
    const missing = problems({ pageBuilt: (url: string) => !url.includes('guides/access') });
    expect(missing.join('\n')).toMatch(/guides\/access.*not a built page/);
  });

  it('fails an evidence triple the graph does not have (an extra page under a measure)', () => {
    const extra = edited((a) => {
      a.scopes.system[0].evidence.push({ ...a.scopes.system[0].evidence[0], url: `${PREFIX}guides/unrelated/` });
    });
    expect(problems({ annexText: extra }).join('\n')).toMatch(/not in the content graph.*guides\/unrelated/);
  });

  it('fails a graph edge the annex leaves out (for example a draft-only rule gone wrong)', () => {
    const dropped = edited((a) => {
      a.scopes.organisation = [];
    });
    expect(problems({ annexText: dropped }).join('\n')).toMatch(/missing from the evidence index.*incident-response/);
  });

  it('fails an evidence entry filed under the wrong scope', () => {
    const moved = edited((a) => {
      a.scopes.system.push(...a.scopes.organisation);
      a.scopes.organisation = [];
    });
    expect(problems({ annexText: moved }).length).toBeGreaterThan(0);
  });

  it('uses the site prefix the gate derives, so an index mounted elsewhere still passes (#103)', () => {
    const moved = { ...links, self: { href: `${PREFIX}v2/data/api/index.json` } };
    expect(problems({ indexLinks: moved, sitePrefix: PREFIX })).toEqual([]);
  });

  it('without the gate prefix, the same moved index fails (negative control for #103)', () => {
    const moved = { ...links, self: { href: `${PREFIX}v2/data/api/index.json` } };
    expect(problems({ indexLinks: moved }).length).toBeGreaterThan(0);
  });

  it('without _links.self or a site prefix the URLs cannot be checked: a problem, no localhost fallback', () => {
    const { self, ...withoutSelf } = links;
    void self;
    expect(problems({ indexLinks: withoutSelf }).join('\n')).toMatch(/no _links\.self/);
    expect(problems({ indexLinks: withoutSelf, sitePrefix: PREFIX })).toEqual([]);
  });

  it('fails a graph edge whose scope is neither system nor organisation, instead of filing it as system', () => {
    const odd = structuredClone(graph) as typeof graph;
    (odd.edges.find((e: { rel: string }) => e.rel === 'classified-as') as { scope: string }).scope = 'vendor';
    expect(problems({ graph: odd }).join('\n')).toMatch(/has scope "vendor", expected system or organisation/);
  });

  describe('every catalog measure is accounted for exactly once (SC-001)', () => {
    it('fails an empty uncovered list when a catalog measure has no evidence', () => {
      expect(problems({ annexText: edited((a) => (a.uncovered = [])) }).join('\n')).toMatch(/not accounted for.*backup/);
    });

    it('fails a covered measure that is also listed as uncovered', () => {
      const both = edited((a) => a.uncovered.push({ id: 'events-logging', label: 'x', nature: 'technical' }));
      expect(problems({ annexText: both }).join('\n')).toMatch(/both covered and uncovered.*events-logging/);
    });

    it('fails a measure listed twice as uncovered', () => {
      const twice = edited((a) => a.uncovered.push({ ...a.uncovered[0] }));
      expect(problems({ annexText: twice }).join('\n')).toMatch(/listed twice.*backup/);
    });

    it('fails a scope entry with no evidence, even when it hides an uncovered measure (review cycle 2)', () => {
      const moved = edited((a) => {
        const backup = a.uncovered.find((u) => u.id === 'backup')!;
        a.uncovered = a.uncovered.filter((u) => u.id !== 'backup');
        a.scopes.system.push({ id: backup.id, label: backup.label, evidence: [] } as never);
      });
      const found = problems({ annexText: moved }).join('\n');
      expect(found).toMatch(/no evidence: backup/);
      expect(found).toMatch(/not accounted for.*backup/);
    });

    it('fails the same measure twice under one scope, empty or with split evidence (review cycle 2)', () => {
      const emptyTwin = edited((a) => a.scopes.system.push({ ...(a.scopes.system[0] as object), evidence: [] } as never));
      expect(problems({ annexText: emptyTwin }).join('\n')).toMatch(/listed twice under system/);
      const split = edited((a) => {
        const [first] = a.scopes.system;
        const half = { ...(first as object), evidence: first.evidence.slice(1) };
        first.evidence = first.evidence.slice(0, 1);
        a.scopes.system.push(half as never);
      });
      expect(problems({ annexText: split }).join('\n')).toMatch(/listed twice under system/);
    });

    it('fails a covered id that is not in the catalog (kills the narrowed-loop mutation)', () => {
      const stray = edited((a) => a.scopes.system.push({ ...(a.scopes.system[0] as object), id: 'not-a-measure' } as never));
      expect(problems({ annexText: stray }).join('\n')).toMatch(/not in the catalog: not-a-measure/);
    });

    it('fails an id that is not in the catalog', () => {
      const stray = edited((a) => a.uncovered.push({ id: 'not-a-measure', label: 'x', nature: 'technical' }));
      expect(problems({ annexText: stray }).join('\n')).toMatch(/not in the catalog.*not-a-measure/);
    });
  });

  it('fails a duplicated evidence entry under one measure', () => {
    const dup = edited((a) => a.scopes.system[0].evidence.push({ ...a.scopes.system[0].evidence[0] }));
    expect(problems({ annexText: dup }).join('\n')).toMatch(/listed twice/);
  });

  describe('the index has the shipped format and nothing else (review cycle 3)', () => {
    it('fails an unknown key under scopes, such as a vendor scope that double-lists a measure', () => {
      const vendor = edited((a) => {
        (a.scopes as Record<string, unknown>).vendor = [{ id: 'backup', label: 'x', evidence: [{ url: `${PREFIX}not/built/` }] }];
      });
      const found = problems({ annexText: vendor }).join('\n');
      expect(found).toMatch(/unknown scope: vendor/);
    });

    it('the schema layer alone catches a shape no explicit check looks at', () => {
      const wrongType = edited((a) => {
        (a as unknown as { catalog: { default: unknown } }).catalog.default = 'yes';
      });
      const found = problems({ annexText: wrongType });
      expect(found.join('\n')).toMatch(/does not match the shipped schema.*\/catalog\/default/);
      // Positive control: the same index with the field intact has no schema problem.
      expect(problems().join('\n')).not.toMatch(/shipped schema/);
    });

    it('fails a key named like an Object.prototype member, at the top level and inside an evidence ref (review cycle 4)', () => {
      for (const key of ['constructor', '__proto__']) {
        const top = annexText.replace(/^\{/, `{"${key}": {"a": 1},`);
        expect(problems({ annexText: top }).join('\n')).toMatch(new RegExp(`shipped schema at /: unknown key "${key}"`));
        const inRef = annexText.replace('"title":', `"${key}": 1, "title":`);
        expect(problems({ annexText: inRef }).join('\n')).toMatch(new RegExp(`shipped schema at /scopes/system/0/evidence/0: unknown key "${key}"`));
      }
    });

    it('reports a null scope entry or a null evidence ref instead of throwing', () => {
      const nullEntry = edited((a) => a.scopes.system.push(null as never));
      expect(() => problems({ annexText: nullEntry })).not.toThrow();
      expect(problems({ annexText: nullEntry }).join('\n')).toMatch(/scope entry is not an object/);
      const nullRef = edited((a) => a.scopes.system[0].evidence.push(null as never));
      expect(() => problems({ annexText: nullRef })).not.toThrow();
      expect(problems({ annexText: nullRef }).join('\n')).toMatch(/evidence entry is not an object/);
    });
  });

  describe('the ADR-0087 stamp (WP06 T029)', () => {
    type Stamped = AnnexJson & { generated?: Record<string, unknown> };
    const stampEdit = (edit: (annex: Stamped) => void) => edited((a) => edit(a as Stamped));

    it('the good fixture is stamped and its content_hash matches (positive control)', () => {
      const annex = JSON.parse(annexText);
      expect(annex.generated.content_hash).toBe(contentHash(annex));
      expect(problems().join('\n')).not.toMatch(/generated|content_hash/);
    });

    it('fails an index without the stamp', () => {
      expect(problems({ annexText: stampEdit((a) => delete a.generated) }).join('\n')).toMatch(/no generated stamp/);
    });

    it('fails a stamp from another producer', () => {
      const found = problems({ annexText: stampEdit((a) => (a.generated!.by = 'doc-kitty-gherkin/1.0.0')) }).join('\n');
      expect(found).toMatch(/\/generated\/by: does not match/);
    });

    it('fails a malformed source_digest or content_hash', () => {
      expect(problems({ annexText: stampEdit((a) => (a.generated!.source_digest = 'sha256:abc')) }).join('\n')).toMatch(/\/generated\/source_digest/);
      expect(problems({ annexText: stampEdit((a) => (a.generated!.content_hash = 'sha256:XYZ')) }).join('\n')).toMatch(/\/generated\/content_hash/);
    });

    it('fails an index whose body no longer matches its content_hash (a hand edit)', () => {
      const handEdited = stampEdit((a) => {
        (a as unknown as { counsel: string[] }).counsel.push('Edited by hand.');
      });
      expect(problems({ annexText: handEdited }).join('\n')).toMatch(/content_hash .* does not match/);
    });
  });

  describe('a site with no classified pages', () => {
    const bare = graphOf([page('p')], []);
    it('passes when neither the file nor the link exists', () => {
      expect(problems({ graph: bare, annexText: undefined, indexLinks: { self: links.self } })).toEqual([]);
    });
    it('fails when the file or the link exists anyway', () => {
      expect(problems({ graph: bare, indexLinks: { self: links.self } }).join('\n')).toMatch(/no classified-as edge.*tom-annex\.json/);
      expect(problems({ graph: bare, annexText: undefined }).join('\n')).toMatch(/no classified-as edge.*_links\.tomAnnex/);
    });
  });
});
