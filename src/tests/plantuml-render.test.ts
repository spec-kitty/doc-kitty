/**
 * `plantumlRender` (ADR-0090): the toolkit's own remark plugin that renders a
 * ```plantuml fence on the PlantUML server. Fake servers stand in for the real
 * one (CI's build-example lane renders the example site on the real service).
 * The two raw HTML shapes pinned here are the contract `diagramFigure` reads.
 */
import { describe, it, expect, afterEach } from 'vitest';
import {
  createPlantumlRender,
  plantumlDocument,
  plantumlFigureHtml,
  plantumlErrorHtml,
} from '../lib/remark/plantuml-render.js';
import diagramFigure from '../lib/rehype/diagram-figure.js';
import { decodePlantuml } from '../scripts/plantuml-include-guard.mjs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { startFakePlantuml, closeAll, trackServer } from './helpers/plantuml-check-harness.js';

interface Node {
  type: string;
  lang?: string;
  value?: string;
  children?: Node[];
}

const fence = (value: string, lang = 'plantuml'): Node => ({ type: 'code', lang, value });
const root = (...children: Node[]): Node => ({ type: 'root', children });
const run = (tree: Node, options: Parameters<typeof createPlantumlRender>[0]) =>
  createPlantumlRender(options)()(tree as never);

/** A `fetch` that records each URL and answers from `respond`. */
function recordingFetch(respond: (url: string) => Response | Promise<Response>) {
  const urls: string[] = [];
  const fetchImpl = (async (input: Parameters<typeof fetch>[0]) => {
    urls.push(String(input));
    return respond(String(input));
  }) as typeof fetch;
  return { urls, fetchImpl };
}

afterEach(closeAll);

describe('plantumlDocument', () => {
  it.each([
    ['a bare body', 'Alice -> Bob', '@startuml\nAlice -> Bob\n@enduml'],
    ['a full document', '\n@startuml\nA -> B\n@enduml\n', '@startuml\nA -> B\n@enduml'],
    ['a JSON document', '@startjson\n{}\n@endjson', '@startuml\n@startjson\n{}\n@endjson\n@enduml'],
    ['a missing @enduml', '@startuml\nA -> B', '@startuml\nA -> B\n@enduml'],
  ])('wraps %s', (_name, source, expected) => {
    expect(plantumlDocument(source)).toBe(expected);
  });
});

describe('the raw HTML contract', () => {
  it('wraps the SVG in a plantuml-diagram figure and classes a class-less SVG', () => {
    expect(plantumlFigureHtml('<?plantuml 1?><svg viewBox="0 0 1 1"><g/></svg>')).toBe(
      '<figure class="plantuml-diagram">\n  <?plantuml 1?><svg class="plantuml-svg" viewBox="0 0 1 1"><g/></svg>\n</figure>',
    );
  });

  it('leaves an SVG that already carries a class untouched', () => {
    const svg = '<svg><g class="entity"/></svg>';
    expect(plantumlFigureHtml(svg)).toBe(`<figure class="plantuml-diagram">\n  ${svg}\n</figure>`);
  });

  it('escapes the message and the source in the error block', () => {
    expect(plantumlErrorHtml(`A -> B : <b>"x"</b> & 'y'`, 'bad <thing>')).toBe(
      '<div class="plantuml-error">\n' +
        '  <p>Error generating PlantUML diagram: bad &lt;thing&gt;</p>\n' +
        '  <pre><code class="language-plantuml">A -&gt; B : &lt;b&gt;&quot;x&quot;&lt;/b&gt; &amp; &#39;y&#39;</code></pre>\n' +
        '</div>',
    );
  });
});

describe('plantumlRender', () => {
  it('replaces every plantuml fence, nested ones too, in document order, and nothing else', async () => {
    const { url } = await startFakePlantuml('refuse');
    const tree = root(
      { type: 'paragraph', children: [{ type: 'text', value: 'intro' }] },
      fence('Alice -> Bob : one'),
      fence('graph LR', 'mermaid'),
      { type: 'blockquote', children: [fence('@startuml\nA -> B : two\n@enduml')] },
    );

    await run(tree, { serverUrl: url });

    const [intro, first, mermaid, quote] = tree.children as Node[];
    expect(intro).toEqual({ type: 'paragraph', children: [{ type: 'text', value: 'intro' }] });
    // The fake echoes the decoded document inside `<svg>`: the request carried it.
    expect(first).toEqual({
      type: 'html',
      value: '<figure class="plantuml-diagram">\n  <svg class="plantuml-svg">@startuml\nAlice -> Bob : one\n@enduml</svg>\n</figure>',
    });
    expect(mermaid).toEqual(fence('graph LR', 'mermaid'));
    expect(quote.children).toEqual([
      {
        type: 'html',
        value: '<figure class="plantuml-diagram">\n  <svg class="plantuml-svg">@startuml\nA -> B : two\n@enduml</svg>\n</figure>',
      },
    ]);
  });

  it('requests serverUrl + the encoded document, one diagram at a time', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const { urls, fetchImpl } = recordingFetch(async () => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight -= 1;
      return new Response('<svg/>');
    });

    await run(root(fence('A -> B'), fence('C -> D')), { serverUrl: 'http://plantuml.test/svg/', fetchImpl });

    expect(maxInFlight).toBe(1);
    expect(urls.map((u) => decodePlantuml(u.replace('http://plantuml.test/svg/', '')))).toEqual([
      '@startuml\nA -> B\n@enduml',
      '@startuml\nC -> D\n@enduml',
    ]);
  });

  it('turns a refused render into an error block that names the status and the server reason', async () => {
    const { url } = await startFakePlantuml('refuse');
    const tree = root(fence('!include http://example.test/x.puml\nA -> B'), fence('C -> D'));

    await run(tree, { serverUrl: url });

    const [refused, rendered] = tree.children as Node[];
    expect(refused.type).toBe('html');
    expect(refused.value).toContain('<div class="plantuml-error">');
    expect(refused.value).toContain('Error generating PlantUML diagram: the PlantUML server answered HTTP 400 (Cannot open URL)');
    expect(refused.value).toContain('!include http://example.test/x.puml');
    // The diagram after the failed one still renders: one node per fence.
    expect(rendered.value).toContain('<figure class="plantuml-diagram">');
  });

  it('turns a server error without a reason header into an error block', async () => {
    const { url } = await startFakePlantuml('refuse', { broken: true });
    const tree = root(fence('A -> B'));
    await run(tree, { serverUrl: url });
    expect(tree.children?.[0].value).toContain('Error generating PlantUML diagram: the PlantUML server answered HTTP 500<');
  });

  it('turns an unreachable server into an error block that names the cause', async () => {
    const { url, server } = await startFakePlantuml('refuse');
    await new Promise((r) => server.close(r));
    const tree = root(fence('A -> B'));
    await run(tree, { serverUrl: url });
    expect(tree.children?.[0].value).toMatch(/Error generating PlantUML diagram: fetch failed: .*ECONNREFUSED/);
  });

  it('does not follow a redirect: the source never reaches a second host', async () => {
    const elsewhere = await startFakePlantuml('refuse');
    const hits: string[] = [];
    const redirecting = trackServer(
      createServer((req, res) => {
        hits.push(req.url ?? '');
        res.writeHead(302, { location: `${elsewhere.url}${(req.url ?? '').replace('/svg/', '')}` }).end();
      }),
    );
    elsewhere.server.on('request', (req) => hits.push(`elsewhere:${req.url}`));
    await new Promise<void>((r) => redirecting.listen(0, '127.0.0.1', r));
    const tree = root(fence('A -> B'));

    await run(tree, { serverUrl: `http://127.0.0.1:${(redirecting.address() as AddressInfo).port}/svg/` });

    expect(tree.children?.[0].value).toMatch(/<div class="plantuml-error">[\s\S]*redirect/i);
    expect(hits).toHaveLength(1);
    expect(hits[0]).not.toMatch(/^elsewhere:/);
  });

  it('turns a request that outlasts the timeout into an error block', async () => {
    const fetchImpl = ((_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      })) as typeof fetch;
    const tree = root(fence('A -> B'));
    await run(tree, { serverUrl: 'http://plantuml.test/svg/', timeoutMs: 20, fetchImpl });
    expect(tree.children?.[0].value).toMatch(/<div class="plantuml-error">[\s\S]*timeout/i);
  });

  it('turns an empty fence into an error block without a request', async () => {
    const { urls, fetchImpl } = recordingFetch(() => new Response('<svg/>'));
    const tree = root(fence('  \n'));
    await run(tree, { serverUrl: 'http://plantuml.test/svg/', fetchImpl });
    expect(urls).toEqual([]);
    expect(tree.children?.[0].value).toContain('Error generating PlantUML diagram: Empty PlantUML content');
  });

  it('emits the shapes diagramFigure reads: a figure it re-wraps, an error it fails the build on', async () => {
    const { url } = await startFakePlantuml('refuse');
    const asRaw = (tree: Node): Node => ({
      type: 'root',
      children: (tree.children ?? []).map((n) => ({ type: 'raw', value: n.value })),
    });

    const ok = root(fence('A -> B'));
    await run(ok, { serverUrl: url });
    const okHast = asRaw(ok);
    diagramFigure()(okHast as never, { data: { dkPlantuml: [{ name: 'Flow' }] } } as never);
    expect(okHast.children?.[0].value).toMatch(/^<figure class="dk-diagram" role="group"><svg class="plantuml-svg">/);
    expect(okHast.children?.[0].value).not.toContain('plantuml-diagram');

    const failed = root(fence('!include http://example.test/x.puml'));
    await run(failed, { serverUrl: url });
    expect(() => diagramFigure()(asRaw(failed) as never, { data: { dkPlantuml: [{}] } } as never)).toThrowError(
      /PlantUML failed to render a plantuml diagram: the PlantUML server answered HTTP 400 \(Cannot open URL\)/,
    );
  });
});
