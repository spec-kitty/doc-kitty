// Package visibility check for the release workflow (#466).
//
// The intended visibility of each published package is recorded in
// docs/ops/releasing.md ("Package visibility"). `PACKAGES` below mirrors that
// record; change both together. The release workflow runs this script with the
// run's GITHUB_TOKEN (`packages: read`) and reads the package's `visibility`
// from the GitHub REST API:
//
//   GET /orgs/{org}/packages/npm/{name}  →  { visibility: 'public' | 'private' | 'internal', … }
//
// Outcomes, per package:
//   ok      — the API answered and the visibility matches the record.
//   error   — the API answered and the visibility does NOT match. The job fails.
//   warning — the token could not read the metadata (GitHub documents this
//             endpoint for classic tokens only, so GITHUB_TOKEN may get 401, 403
//             or 404), or the request failed. The job stays green but prints a
//             loud warning that points at the manual checklist item in
//             releasing.md. Unreadable is never reported as a pass.
//
// Pure decision + a thin I/O shell, so `node --test .github/scripts/*.test.mjs` proves the
// decision offline.

export const ORG = 'spec-kitty';

// Recorded intent (docs/ops/releasing.md, "Package visibility"). Only packages
// with a recorded decision belong here. `doc-kitty-mcp` (#408) is not listed:
// it is expected to follow the same rule, but that is the Architect's call.
export const PACKAGES = Object.freeze({
  'doc-toolkit': 'public',
});

const MANUAL = 'Check it by hand on the package settings page and record the date (docs/ops/releasing.md, "Package visibility").';

/**
 * @param {{name:string, expected:string, status?:number, body?:unknown, error?:string}} input
 *   `status`/`body` are the API response; `error` is a request failure message.
 * @returns {{level:'ok'|'error'|'warning', message:string}}
 */
export function decideVisibility({ name, expected, status, body, error }) {
  const pkg = `@${ORG}/${name}`;
  if (error) {
    return { level: 'warning', message: `${pkg}: could not query package metadata (${error}). Visibility NOT verified. ${MANUAL}` };
  }
  if (status !== 200) {
    return {
      level: 'warning',
      message: `${pkg}: the token cannot read package metadata (HTTP ${status}). Visibility NOT verified. ${MANUAL}`,
    };
  }
  const actual = body && typeof body === 'object' ? body.visibility : undefined;
  if (typeof actual !== 'string') {
    return { level: 'warning', message: `${pkg}: the API response has no visibility field. Visibility NOT verified. ${MANUAL}` };
  }
  if (actual !== expected) {
    return {
      level: 'error',
      message: `${pkg} is ${actual} on GitHub Packages, but the recorded visibility is ${expected}. An org owner must set it on the package settings page, or the record in docs/ops/releasing.md must change.`,
    };
  }
  return { level: 'ok', message: `${pkg} is ${actual}, as recorded.` };
}

async function query(name, token) {
  const url = `https://api.github.com/orgs/${ORG}/packages/npm/${encodeURIComponent(name)}`;
  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    let body;
    try {
      body = await res.json();
    } catch {
      body = undefined;
    }
    return { status: res.status, body };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

function isMain() {
  try {
    return import.meta.url === new URL(`file://${process.argv[1]}`).href;
  } catch {
    return false;
  }
}

if (isMain()) {
  const token = process.env.GITHUB_TOKEN;
  let failed = false;
  for (const [name, expected] of Object.entries(PACKAGES)) {
    const { level, message } = decideVisibility({ name, expected, ...(await query(name, token)) });
    if (level === 'ok') process.stdout.write(`${message}\n`);
    else process.stdout.write(`::${level}::${message}\n`);
    if (level === 'error') failed = true;
  }
  process.exit(failed ? 1 : 0);
}
