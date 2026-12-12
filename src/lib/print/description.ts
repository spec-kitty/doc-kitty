/**
 * The `description` a print document passes to Starlight (#474). Starlight caps a page
 * description at 180 characters, but a section's `purpose` has no limit, so a long one
 * failed the build. The cover still prints the whole purpose; only the page's meta
 * description is shortened, on a word boundary, with an ellipsis.
 */
export const STARLIGHT_DESCRIPTION_MAX = 180;

export function printDescription(text: string, max = STARLIGHT_DESCRIPTION_MAX): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const head = clean.slice(0, max - 1);
  const space = head.lastIndexOf(' ');
  const cut = (space > 0 ? head.slice(0, space) : head).replace(/[\s,;:.–—-]+$/, '');
  return `${cut}…`;
}
