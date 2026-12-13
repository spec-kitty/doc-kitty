/**
 * `plantumlRender` — the remark plugin that renders every ```plantuml fence to
 * SVG on a self-hosted PlantUML server (ADR-0090; it replaces the
 * `astro-plantuml` dependency, whose `glob` and `axios` trees the toolkit never
 * used). Build mode only: PlantUML has no client renderer.
 *
 * For each `lang === 'plantuml'` code node it requests
 * `<serverUrl><encoded source>` and replaces the node with one raw `html` node:
 *   - on success `<figure class="plantuml-diagram">` holding the server's SVG;
 *   - on failure `<div class="plantuml-error">` holding the message and source.
 * Both shapes are the contract `diagramFigure` (rehype) reads: it re-wraps the
 * figure into the shared `dk-diagram` figure and fails the build on the error
 * block. The plugin never throws for one diagram, so every fence on a page is
 * replaced and the figure index stays in step with `plantumlMeta`'s stash.
 *
 * Ordering: `plantumlMeta` runs BEFORE this plugin (it strips the `'` metadata
 * and injects the skinparam preamble into the still-`code` node).
 *
 * The request uses Node's `fetch`. It does not read `HTTP_PROXY`/`HTTPS_PROXY`
 * unless Node itself is told to (`NODE_USE_ENV_PROXY=1`), and it does not
 * follow a redirect: the source goes to the configured server only.
 */
import { encodePlantuml } from '../../scripts/plantuml-include-guard.mjs';

/** How long one render request may take before it fails. */
export const DEFAULT_PLANTUML_TIMEOUT_MS = 10_000;

export interface PlantumlRenderOptions {
  /** The PlantUML SVG endpoint, with its trailing `/svg/`. */
  serverUrl: string;
  /** Per-request timeout in milliseconds (default {@link DEFAULT_PLANTUML_TIMEOUT_MS}). */
  timeoutMs?: number;
  /** The `fetch` to use (tests inject one; default: the global `fetch`). */
  fetchImpl?: typeof fetch;
}

/** Minimal structural mdast node — enough to find plantuml fences and replace them. */
interface MdastNode {
  type: string;
  lang?: string | null;
  value?: string;
  children?: MdastNode[];
  [key: string]: unknown;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * The document the server renders: the trimmed source inside
 * `@startuml`/`@enduml`, added when the source does not already open and close
 * with them. An `@startjson`/`@startyaml` document is wrapped too; the server
 * renders the inner document.
 */
export function plantumlDocument(source: string): string {
  let text = source.trim();
  if (!text.startsWith('@startuml')) text = `@startuml\n${text}`;
  if (!text.endsWith('@enduml')) text = `${text}\n@enduml`;
  return text;
}

/** The raw HTML for a rendered diagram: the SVG inside a `plantuml-diagram` figure. */
export function plantumlFigureHtml(svg: string): string {
  const classed = svg.includes('class=') ? svg : svg.replace('<svg', '<svg class="plantuml-svg"');
  return `<figure class="plantuml-diagram">\n  ${classed}\n</figure>`;
}

/** The raw HTML for a failed render: the message and the diagram source. */
export function plantumlErrorHtml(source: string, message: string): string {
  return (
    `<div class="plantuml-error">\n` +
    `  <p>Error generating PlantUML diagram: ${escapeHtml(message)}</p>\n` +
    `  <pre><code class="language-plantuml">${escapeHtml(source)}</code></pre>\n` +
    `</div>`
  );
}

/** A `fetch` failure's message, with the underlying cause (`ECONNREFUSED`, …) when there is one. */
function failureMessage(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const cause = (err as { cause?: unknown }).cause;
  const detail = cause instanceof Error ? cause.message || (cause as { code?: string }).code : undefined;
  return detail ? `${err.message}: ${detail}` : err.message;
}

/** Render one diagram source to its SVG text. Throws on an empty source, a failed request or a non-2xx answer. */
async function renderSvg(source: string, options: Required<PlantumlRenderOptions>): Promise<string> {
  if (source.trim() === '') throw new Error('Empty PlantUML content');
  const url = `${options.serverUrl}${encodePlantuml(plantumlDocument(source))}`;
  // A redirect is refused: it would send the encoded source to a host the
  // self-hosted guard (`resolvePlantumlServerUrl`) never saw.
  const response = await options.fetchImpl(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(options.timeoutMs),
  });
  if (!response.ok) {
    // The server names a diagram error (a syntax error, a refused `!include`) in this header.
    const reason = response.headers.get('x-plantuml-diagram-error');
    await response.body?.cancel();
    throw new Error(`the PlantUML server answered HTTP ${response.status}${reason ? ` (${reason})` : ''}`);
  }
  return response.text();
}

/** Collect every `lang === 'plantuml'` code node with its parent, in document order. */
function collectFences(node: MdastNode, out: { parent: MdastNode; index: number }[]): void {
  const children = node.children;
  if (!Array.isArray(children)) return;
  children.forEach((child, index) => {
    if (child.type === 'code' && child.lang === 'plantuml') out.push({ parent: node, index });
    else collectFences(child, out);
  });
}

/**
 * Build the remark plugin for one server. Returns a plugin factory, assignable
 * to Astro's `RemarkPlugin` (a unified `Plugin<[], Root>`).
 */
export function createPlantumlRender(options: PlantumlRenderOptions) {
  const resolved: Required<PlantumlRenderOptions> = {
    serverUrl: options.serverUrl,
    timeoutMs: options.timeoutMs ?? DEFAULT_PLANTUML_TIMEOUT_MS,
    fetchImpl: options.fetchImpl ?? fetch,
  };
  return function plantumlRender() {
    return async function transformer(tree: MdastNode): Promise<void> {
      const fences: { parent: MdastNode; index: number }[] = [];
      collectFences(tree, fences);
      // One request at a time, in document order. Each fence is replaced by
      // exactly one node, so the collected indices stay valid.
      for (const { parent, index } of fences) {
        const siblings = parent.children as MdastNode[];
        const source = siblings[index].value ?? '';
        let html: string;
        try {
          html = plantumlFigureHtml(await renderSvg(source, resolved));
        } catch (err) {
          html = plantumlErrorHtml(source, failureMessage(err));
        }
        siblings[index] = { type: 'html', value: html };
      }
    };
  };
}
