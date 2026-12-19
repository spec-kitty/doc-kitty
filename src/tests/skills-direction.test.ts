/**
 * The skills' direction (#504, FR-009, SC-003): the native skills ship in the
 * toolkit and are not retired when open-packs ships the convention doctrine
 * (ADR-0092). The statements that said otherwise must not come back.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Files that state the skills' direction. */
const DIRECTION_FILES = ['agents/README.md', 'AGENTS.md', 'README.md', 'doctrine/README.md'];

/** The retired direction, as the files worded it. Matched across line breaks. */
const RETIRED_PHRASES = ['retired once', 'retired in its favour', 'are then retired'];

/** The retired-direction phrases found in `text`, whitespace-normalised and case-insensitive. */
function retiredDirectionPhrases(text: string): string[] {
  const flat = text.replace(/\s+/g, ' ').toLowerCase();
  return RETIRED_PHRASES.filter((p) => flat.includes(p));
}

describe('the skills are not stated as retired', () => {
  it.each(DIRECTION_FILES)('%s does not state the retired direction', (file) => {
    const text = readFileSync(path.join(REPO_ROOT, file), 'utf8');
    expect(retiredDirectionPhrases(text)).toEqual([]);
  });

  it('flags a seeded statement of the retired direction (positive control)', () => {
    const seeded = 'Once open-packs ships the pack, the `agents/` skills\n  point to it and are then retired.';
    expect(retiredDirectionPhrases(seeded)).toEqual(['are then retired']);
    expect(retiredDirectionPhrases('The skills are Retired\nonce open-packs ships it.')).toEqual(['retired once']);
    expect(retiredDirectionPhrases('the skills are retired in its favour')).toEqual(['retired in its favour']);
  });
});
