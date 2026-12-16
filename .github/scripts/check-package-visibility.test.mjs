// Offline proof of the release workflow's package visibility decision (#466).
// Runnable: `node --test .github/scripts/*.test.mjs`.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decideVisibility, exitCode, PACKAGES } from './check-package-visibility.mjs';

const base = { name: 'doc-toolkit', expected: 'public' };

test('matching visibility → ok', () => {
  const r = decideVisibility({ ...base, status: 200, body: { visibility: 'public' } });
  assert.equal(r.level, 'ok');
});

test('private when public is recorded → error (job fails)', () => {
  const r = decideVisibility({ ...base, status: 200, body: { visibility: 'private' } });
  assert.equal(r.level, 'error');
  assert.match(r.message, /is private/);
});

test('HTTP 403 (token cannot read the endpoint) → warning, never a pass', () => {
  const r = decideVisibility({ ...base, status: 403, body: { message: 'nope' } });
  assert.equal(r.level, 'warning');
  assert.match(r.message, /NOT verified/);
  assert.match(r.message, /releasing\.md/);
});

test('fails closed: missing token and 404 are errors, and only errors exit 1', () => {
  assert.equal(decideVisibility({ ...base, missingToken: true }).level, 'error');
  const notFound = decideVisibility({ ...base, status: 404, body: { message: 'Not Found' } });
  assert.equal(notFound.level, 'error');
  assert.match(notFound.message, /invisible to this token/);
  assert.equal(exitCode(['ok', 'error']), 1);
  assert.equal(exitCode(['ok', 'warning']), 0);
});

test('request failure → warning', () => {
  const r = decideVisibility({ ...base, error: 'ECONNRESET' });
  assert.equal(r.level, 'warning');
  assert.match(r.message, /NOT verified/);
});

test('200 without a visibility field → warning, not ok', () => {
  assert.equal(decideVisibility({ ...base, status: 200, body: {} }).level, 'warning');
  assert.equal(decideVisibility({ ...base, status: 200, body: undefined }).level, 'warning');
});

test('releasing.md records the same visibility the script checks', () => {
  const doc = readFileSync(new URL('../../docs/ops/releasing.md', import.meta.url), 'utf8');
  for (const [name, visibility] of Object.entries(PACKAGES)) {
    assert.match(doc, new RegExp(`\\| \`@open-kitty/${name}\` \\| \\*\\*${visibility}\\*\\*`));
  }
});

test('release.yml runs the check with packages: read', () => {
  const wf = readFileSync(new URL('../workflows/release.yml', import.meta.url), 'utf8');
  const start = wf.indexOf('\n  visibility:\n');
  assert.ok(start > 0, 'release.yml has a visibility job');
  const job = wf.slice(start);
  const permissions = job.match(/\n {4}permissions:\n((?: {6}\S.*\n)+)/);
  assert.ok(permissions, 'the visibility job has a permissions block');
  assert.match(permissions[1], /^ {6}packages: read\b/m);
  assert.doesNotMatch(job, /packages: write/);
  assert.match(job, /node \.github\/scripts\/check-package-visibility\.mjs/);
});
