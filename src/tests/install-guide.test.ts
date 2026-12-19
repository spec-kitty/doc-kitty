/**
 * The install guide must not drift from what the toolkit declares
 * (src/package.json) or from what the consumption-test fixture actually installs
 * and configures (tests/consumption/consumer-fixture).
 *
 * There is ONE install guide: docs/guides/consumer-setup.md, published on the
 * toolkit's own docs site (ADR-0092). The example used to carry a shorter copy
 * (#193); it drifted, so it was retired, and the example links the guide.
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));
const GUIDE = path.join(REPO_ROOT, 'docs/guides/consumer-setup.md');
const GUIDE_URL = 'https://open-kitty.github.io/doc-kitty/guides/consumer-setup/';
const RETIRED_COPY = path.join(REPO_ROOT, 'example/docs/guides/install.md');
const GETTING_STARTED = path.join(REPO_ROOT, 'example/docs/guides/getting-started.md');
const FIXTURE = path.join(REPO_ROOT, 'tests/consumption/consumer-fixture');

interface Manifest {
  name: string;
  version: string;
  engines?: { node?: string };
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  publishConfig?: { registry?: string };
}
const readJson = (p: string): Manifest => JSON.parse(readFileSync(p, 'utf8')) as Manifest;
const toolkit = readJson(path.join(REPO_ROOT, 'src/package.json'));
const fixture = readJson(path.join(FIXTURE, 'package.json'));
const fixtureDeps = { ...fixture.dependencies, ...fixture.devDependencies };
/** The peers every consumer installs (the optional ones are opt-in features). */
const PEERS = Object.keys(toolkit.peerDependencies ?? {}).filter((p) => !toolkit.peerDependenciesMeta?.[p]?.optional);

const guide = readFileSync(GUIDE, 'utf8');

/** One `pnpm add …` line, as `name -> spec`. */
function pnpmAdd(line: string): Map<string, string> {
  const specs = new Map<string, string>();
  for (const token of line.trim().split(/\s+/).slice(2)) {
    const at = token.lastIndexOf('@');
    if (at > 0) specs.set(token.slice(0, at), token.slice(at + 1));
    else specs.set(token, '');
  }
  return specs;
}
const addLines = guide.split('\n').filter((l) => l.trim().startsWith('pnpm add '));

describe('the install guide: docs/guides/consumer-setup.md', () => {
  it('is the only install guide: the example copy is retired', () => {
    expect(existsSync(GUIDE), `${GUIDE} is missing`).toBe(true);
    expect(existsSync(RETIRED_COPY), `${RETIRED_COPY} is back: link ${GUIDE_URL} instead`).toBe(false);
  });

  it('installs the current release and the peers at the fixture versions in every pnpm add', () => {
    expect(addLines.filter((l) => pnpmAdd(l).has(toolkit.name)).length).toBeGreaterThan(0);
    // The build-mode install (#314) is a follow-up add; keep it covered.
    expect(addLines.filter((l) => !pnpmAdd(l).has(toolkit.name)).length).toBeGreaterThan(0);
    for (const line of addLines) {
      const specs = pnpmAdd(line);
      if (!specs.has(toolkit.name)) {
        // A follow-up add (#314: `pnpm add playwright@…`) installs only optional
        // peers, each at exactly the version the toolkit declares.
        for (const [name, spec] of specs) {
          expect(toolkit.peerDependenciesMeta?.[name]?.optional, `${name} in ${line}`).toBe(true);
          expect(spec, `${name} in ${line}`).toBe(toolkit.peerDependencies![name]);
        }
        continue;
      }
      expect(specs.get(toolkit.name), line).toBe(toolkit.version);
      for (const peer of PEERS) expect(specs.get(peer), `${peer} in ${line}`).toBe(fixtureDeps[peer]);
    }
  });

  it('states the Node floor of engines.node and names no other toolkit release to pin', () => {
    expect(toolkit.engines?.node).toBeTruthy();
    expect(guide).toContain(`\`${toolkit.engines!.node}\``);
    for (const [, version] of guide.matchAll(/@open-kitty\/doc-toolkit@(\d+\.\d+\.\d+)/g)) {
      expect(version).toBe(toolkit.version);
    }
  });

  it('names every required peer with its own declared range', () => {
    expect(PEERS.length).toBeGreaterThan(0);
    // The prose pairs each peer with its range: `peer` (`range`). Matching the
    // pair, not the two halves apart, catches two ranges swapped between peers.
    const prose = guide.replace(/\s+/g, ' ');
    for (const peer of PEERS) {
      expect(prose, peer).toContain(`\`${peer}\` (\`${toolkit.peerDependencies![peer]}\`)`);
    }
  });

  it('does not send a reader to the retired example copy', () => {
    expect(guide).not.toContain('doc-kitty/example/guides/install');
    expect(guide).not.toMatch(/\]\([^)]*guides\/install\/?\)/);
  });

  it('maps the package scope to the publishConfig registry', () => {
    const scope = toolkit.name.split('/')[0];
    expect(guide).toContain(`${scope}:registry=${toolkit.publishConfig?.registry}`);
  });

  it('says @astrojs/sitemap comes with the toolkit', () => {
    expect(toolkit.dependencies?.['@astrojs/sitemap']).toBeTruthy();
    expect(guide).toMatch(/`@astrojs\/sitemap` comes with the toolkit/);
  });

  it('wires the same entry points the fixture uses', () => {
    const astroConfig = readFileSync(path.join(FIXTURE, 'astro.config.mjs'), 'utf8');
    const contentConfig = readFileSync(path.join(FIXTURE, 'src/content.config.ts'), 'utf8');
    for (const source of [astroConfig, contentConfig]) {
      for (const [, names, from] of source.matchAll(/import \{([^}]+)\} from '(@open-kitty\/doc-toolkit[^']*)'/g)) {
        expect(guide, from).toContain(`from '${from}'`);
        for (const name of names.split(',').map((n) => n.trim()).filter(Boolean)) {
          expect(guide, name).toContain(name);
        }
      }
    }
  });

  it('links the 0.3 to 0.4 migration guide', () => {
    expect(guide).toContain('](../migrations/0.3-to-0.4.md)');
  });

  it('is where the example sends a consumer', () => {
    expect(readFileSync(GETTING_STARTED, 'utf8')).toContain(`](${GUIDE_URL})`);
  });
});
