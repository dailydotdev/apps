import type { Redirect } from 'next';

// Names people and crawlers ask for that have no tag of their own. Cursor has
// no exact match, so its redirect stays temporary in case it gets a tag.
const TAG_ALIASES = new Map([
  ['codex', { tag: 'openai-codex', permanent: true }],
  ['cursor', { tag: 'ai-coding', permanent: false }],
]);

export const getCanonicalTagRedirect = (
  tag: string,
  subpath = '',
): Redirect | null => {
  const slug = tag.toLowerCase();
  const alias = TAG_ALIASES.get(slug);
  const canonicalTag = alias?.tag ?? slug;

  if (canonicalTag === tag) {
    return null;
  }

  return {
    destination: `/tags/${encodeURIComponent(canonicalTag)}${subpath}`,
    permanent: alias?.permanent ?? true,
  };
};
