import { apiUrl } from './config';
import { webappUrl } from './constants';
import { checkIsExtension, isExtension } from './func';

export const urlStartRegexMatch = /^https?:\/\//i;

// Same pattern as zod's `z.regexes.domain`
const domainRegex =
  /^([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

// Same result as zod's `z.url({ protocol: /^https?$/, hostname:
// z.regexes.domain, normalize: true })` after prepending https:// to bare hosts
export const parseHttpUrl = (value: unknown): string | null => {
  if (typeof value !== 'string') {
    return null;
  }

  const withProtocol = urlStartRegexMatch.test(value)
    ? value
    : `https://${value}`;

  try {
    const url = new URL(withProtocol.trim());

    if (
      !domainRegex.test(url.hostname) ||
      (url.protocol !== 'http:' && url.protocol !== 'https:')
    ) {
      return null;
    }

    return url.href;
  } catch (_) {
    return null;
  }
};

export const getTagPageLink = (tag: string): string =>
  `${process.env.NEXT_PUBLIC_WEBAPP_URL}tags/${encodeURIComponent(tag)}`;

export const getPostPath = (post: {
  id: string;
  slug?: string | null;
}): string => `${webappUrl}posts/${post.slug || post.id}`;

export function isValidHttpUrl(link: string): boolean {
  try {
    const url = new URL(link);

    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

const validSchema = ['http:', 'https:'];
export const withHttps = (url: string): string =>
  url.replace(/^(?:(.*:)?\/\/)?(.*)/i, (match, schema, nonSchemaUrl) => {
    return validSchema.includes(schema) ? match : `https://${nonSchemaUrl}`;
  });

export const withoutProtocol = (url: string): string =>
  url.replace(/(^\w+:|^)\/\//, '');

export const stripLinkParameters = (link: string): string => {
  const { origin, pathname } = new URL(link);

  return origin + pathname;
};

export const getDomainFromUrl = (link: string): string => {
  try {
    return new URL(withHttps(link)).hostname.replace(/^www\./, '');
  } catch (_) {
    return link;
  }
};

// Anything smaller comes back upscaled from the icon service, so it's the floor.
const MIN_SITE_ICON_SIZE = 96;

const buildIconUrl = (url: string, size: number): string =>
  `${apiUrl}/icon?url=${encodeURIComponent(url)}&size=${Math.round(size)}`;

// A site's own icon — a company or technology's real logo — proxied and cached
// by the API from the given domain or URL.
export const getSiteIconUrl = ({
  url,
  size = MIN_SITE_ICON_SIZE,
}: {
  url: string;
  size?: number;
}): string => buildIconUrl(url, Math.max(size, MIN_SITE_ICON_SIZE));

// Shortcut favicons. `fallback=none` makes the API answer an unknown site with
// an empty 404 instead of Google's grey globe, so the caller's `onError` letter
// fallback shows.
export const getShortcutIconUrl = (url: string, size: number): string =>
  `${buildIconUrl(url, size)}&fallback=none`;

export const removeQueryParam = (url: string, param: string): string => {
  const link = new URL(url);
  link.searchParams.delete(param);
  return link.toString();
};

export const setQueryParams = (
  url: string,
  params: Record<string, string>,
): string => {
  const link = new URL(url);
  Object.entries(params).forEach(([param, value]) => {
    link.searchParams.set(param, value);
  });
  return link.toString();
};

export const objectToQueryParams = (params: Record<string, string>): string => {
  const link = new URLSearchParams();

  Object.entries(params).forEach(([param, value]) => {
    if (value === undefined || value === null) {
      return;
    }

    link.set(param, value);
  });

  return link.toString();
};

export const link = {
  post: {
    create: `${webappUrl}squads/create`,
  },
  search: {
    requestKeys:
      'mailto:hi@daily.dev?subject=I want more invites for daily.dev search',
  },
  referral: {
    defaultUrl: 'https://daily.dev',
  },
};

export const getPathnameWithQuery = (
  pathname: string,
  params: URLSearchParams | string,
): string => {
  const [basePath, existingQuery] = pathname.split('?');
  const merged = new URLSearchParams(existingQuery?.trim());
  const overrides = new URLSearchParams(params);
  overrides.forEach((value, key) => {
    merged.set(key, value);
  });
  const queryString = merged.toString();

  return `${basePath}${queryString ? `?${queryString}` : ''}`;
};

// For hrefs that must reach the webapp whoever renders them: on the extension
// a root-relative path resolves against `chrome-extension://<id>` and 404s.
export const toWebappHref = (path: string): string =>
  path.startsWith('/') ? `${webappUrl}${path.slice(1)}` : path;

// For links that leave the tab (share, copy): `webappUrl` is a bare `/` on the
// webapp, and the share pipeline runs `new URL(link)` on whatever it is handed.
// An absolute `webappUrl` (the extension) passes through unchanged.
export const getAbsoluteWebappUrl = (path = ''): string => {
  const url = `${webappUrl}${path}`;
  const origin = globalThis?.location?.origin;

  return origin ? new URL(url, origin).toString() : url;
};

export const agentsHighlightsPath = '/highlights/vibes';

export const agentsHighlightsUrl = `${webappUrl}${agentsHighlightsPath.slice(
  1,
)}`;

export const withPrefix = (prefix: string, url?: string): string => {
  if (!url) {
    return '';
  }

  if (url.includes(prefix)) {
    return url;
  }

  return `${prefix}${url}`;
};

export const fromCDN = (path: string): string => {
  let cdnPrefix = isExtension ? webappUrl : '';

  if (process.env.NEXT_PUBLIC_CDN_ASSET_PREFIX) {
    cdnPrefix = process.env.NEXT_PUBLIC_CDN_ASSET_PREFIX;
  }

  return `${cdnPrefix}${path}`;
};

// A path normalized to `//host` (e.g. from `/.//host`) leaves the origin.
const isProtocolRelative = (path: string): boolean => path.startsWith('//');

// For redirect targets read from the query string: anything that would leave
// the current origin falls back.
export const getSameOriginPath = (
  target: string | null | undefined,
  fallback = '/',
): string => {
  if (!target) {
    return fallback;
  }

  try {
    const origin = globalThis?.location?.origin ?? 'http://localhost';
    const url = new URL(target, origin);
    const path = `${url.pathname}${url.search}${url.hash}`;

    return url.origin === origin && !isProtocolRelative(path) ? path : fallback;
  } catch {
    return fallback;
  }
};

export const getRedirectNextPath = (params: URLSearchParams): string => {
  const next = params.get('next');

  let nextPath = '/';

  if (next) {
    try {
      const nextUrl = new URL(next, 'http://localhost');
      // infinite redirect loop prevention
      nextUrl.searchParams.delete('next');

      // we ignore url origin since we don't allow cross-origin redirects
      if (!isProtocolRelative(nextUrl.pathname)) {
        nextPath = getPathnameWithQuery(nextUrl.pathname, nextUrl.searchParams);
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(error);
    }
  }

  return checkIsExtension() ? `${webappUrl}${nextPath}` : nextPath;
};

// Extension routes don't exist on the webapp, so `next` is dropped there.
export const getBuyCoresUrl = ({
  origin,
  next,
}: {
  origin: string;
  next?: string;
}): string => {
  const params = new URLSearchParams({ origin });

  if (next && !checkIsExtension()) {
    params.set('next', next);
  }

  return getPathnameWithQuery(`${webappUrl}cores`, params);
};

/* A function, not a constant: `webappUrl` comes from the environment, and a
   module-level template literal captures it before a test can set it. */
export const getHighlightsUrl = (highlightId?: string): string => {
  const base = `${webappUrl}highlights`;

  return highlightId ? `${base}?highlight=${highlightId}` : base;
};
