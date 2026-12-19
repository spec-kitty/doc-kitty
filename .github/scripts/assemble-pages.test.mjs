// Proof of the Pages assembly on one fixture: the two sites land side by side,
// and the same fixture with a colliding route fails without writing anything.
// Runnable offline: `node --test .github/scripts/*.test.mjs`.

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { assemblePages } from './assemble-pages.mjs';

function fixture({ collide = false } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'assemble-pages-'));
  const w = (rel, body) => {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), body);
  };
  w('site/index.html', 'toolkit hub');
  w('site/guides/consumer-setup/index.html', 'install guide');
  w('example/index.html', 'example hub');
  w('example/guides/getting-started/index.html', 'example guide');
  if (collide) w('site/example/index.html', 'a toolkit page at the example path');
  return { root, siteDist: path.join(root, 'site'), exampleDist: path.join(root, 'example'), out: path.join(root, 'out') };
}

test('the toolkit site lands at the root and the example under example/', () => {
  const f = fixture();
  try {
    assert.deepEqual(assemblePages(f), { ok: true });
    assert.equal(readFileSync(path.join(f.out, 'index.html'), 'utf8'), 'toolkit hub');
    assert.equal(readFileSync(path.join(f.out, 'guides/consumer-setup/index.html'), 'utf8'), 'install guide');
    assert.equal(readFileSync(path.join(f.out, 'example/index.html'), 'utf8'), 'example hub');
    assert.equal(readFileSync(path.join(f.out, 'example/guides/getting-started/index.html'), 'utf8'), 'example guide');
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('the same fixture fails when the toolkit site emits an example/ route', () => {
  const f = fixture({ collide: true });
  try {
    const result = assemblePages(f);
    assert.equal(result.ok, false);
    assert.match(result.reason, /example exists/);
    assert.equal(existsSync(f.out), false, 'nothing is assembled');
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('a missing build fails', () => {
  const f = fixture();
  try {
    rmSync(path.join(f.exampleDist, 'index.html'));
    assert.match(assemblePages(f).reason, /example dist .* has no index\.html/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});
