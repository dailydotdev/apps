import type { ServerResponse } from 'http';

// Same freshness as the `revalidate: 60` these pages had under ISR, cached at
// the CDN instead of the ISR store.
export const PUBLIC_PAGE_CACHE_CONTROL =
  'public, max-age=0, s-maxage=60, stale-while-revalidate=86400';

export const setPublicPageCacheControl = (res: ServerResponse): void => {
  res.setHeader('Cache-Control', PUBLIC_PAGE_CACHE_CONTROL);
};
