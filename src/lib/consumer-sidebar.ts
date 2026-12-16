/**
 * What the toolkit reads from a sidebar the consumer wrote (ADR-0091). It reads only:
 * such a sidebar is used as written (C-004).
 */
import { GROUP_INDEX_ATTR } from './route-shaping.js';

/**
 * Whether a sidebar the consumer wrote marks a group's index link (ADR-0091): a link
 * item with `attrs: { 'data-dk-group-index': '' }`. The renderer shows such a link as
 * its group's label, and only when it is the group's first item, so a mark anywhere
 * else would be dropped without a word. It throws there instead. `where` names the
 * option in the message. Nothing in the sidebar is changed.
 */
export function marksGroupIndex(sidebar: unknown, where: string): boolean {
  let marked = false;
  const visit = (items: unknown, inGroup: boolean, at: string): void => {
    if (!Array.isArray(items)) return;
    items.forEach((item, position) => {
      if (typeof item !== 'object' || item === null) return;
      const { attrs, items: children, label, autogenerate } = item as {
        attrs?: unknown;
        items?: unknown;
        label?: unknown;
        autogenerate?: unknown;
      };
      const here = `${at}[${position}]`;
      // An `autogenerate` item is a group whose links Starlight makes: a mark on it, or in
      // its `attrs`, would land on the group or on every generated link.
      const generatedAttrs = typeof autogenerate === 'object' && autogenerate !== null ? (autogenerate as { attrs?: unknown }).attrs : undefined;
      if (typeof generatedAttrs === 'object' && generatedAttrs !== null && GROUP_INDEX_ATTR in generatedAttrs) {
        throw new Error(`[dk-config] ${here}.autogenerate.attrs: "${GROUP_INDEX_ATTR}" would mark every generated link, not one group index`);
      }
      if (typeof attrs === 'object' && attrs !== null && GROUP_INDEX_ATTR in attrs) {
        if (Array.isArray(children) || (typeof autogenerate === 'object' && autogenerate !== null)) {
          throw new Error(`[dk-config] ${here}: "${GROUP_INDEX_ATTR}" marks a link, not a group`);
        }
        if (!inGroup || position !== 0) {
          throw new Error(
            `[dk-config] ${here}${typeof label === 'string' ? ` ("${label}")` : ''}: "${GROUP_INDEX_ATTR}" marks the index link of a group, so it must be the first item of a group's items`,
          );
        }
        marked = true;
      }
      visit(children, true, `${here}.items`);
    });
  };
  visit(sidebar, false, where);
  return marked;
}
