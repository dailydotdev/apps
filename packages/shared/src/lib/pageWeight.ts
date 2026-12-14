export interface PageWeight {
  total_bytes: number;
  document_bytes: number;
  js_bytes: number;
  css_bytes: number;
  image_bytes: number;
  api_bytes: number;
  other_bytes: number;
  requests: number;
  api_requests: number;
  cached_requests: number;
  unmeasured_requests: number;
  truncated: boolean;
}

type ResourceKind = 'js' | 'css' | 'image' | 'api' | 'other';

const IMAGE_EXTENSION = /\.(avif|gif|ico|jpe?g|png|svg|webp)$/i;
const IMAGE_INITIATORS = ['img', 'image'];
// Each fetch is its own request even when the URL repeats (every GraphQL call
// posts to the same URL). Other URLs repeat when a prefetched chunk is later
// run as a script, which is one download.
const REQUEST_INITIATORS = ['fetch', 'xmlhttprequest', 'beacon'];

const getKind = (entry: PerformanceResourceTiming, url: URL): ResourceKind => {
  if (url.pathname.endsWith('/graphql')) {
    return 'api';
  }
  if (/\.m?js$/i.test(url.pathname) || entry.initiatorType === 'script') {
    return 'js';
  }
  if (url.pathname.endsWith('.css')) {
    return 'css';
  }
  if (
    IMAGE_INITIATORS.includes(entry.initiatorType) ||
    IMAGE_EXTENSION.test(url.pathname) ||
    url.pathname.includes('/image/upload/')
  ) {
    return 'image';
  }
  return 'other';
};

const parseUrl = (name: string): URL | null => {
  try {
    const url = new URL(name);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
};

export const getPageWeight = (
  navigation: PerformanceNavigationTiming | undefined,
  resources: PerformanceResourceTiming[],
  bufferSize: number,
): PageWeight => {
  const weight: PageWeight = {
    total_bytes: 0,
    document_bytes: navigation?.transferSize ?? 0,
    js_bytes: 0,
    css_bytes: 0,
    image_bytes: 0,
    api_bytes: 0,
    other_bytes: 0,
    requests: navigation ? 1 : 0,
    api_requests: 0,
    cached_requests: 0,
    unmeasured_requests: 0,
    truncated: resources.length >= bufferSize,
  };

  const downloads = new Map<string, PerformanceResourceTiming>();
  const requests: PerformanceResourceTiming[] = [];
  resources.forEach((entry) => {
    if (REQUEST_INITIATORS.includes(entry.initiatorType)) {
      requests.push(entry);
      return;
    }
    const seen = downloads.get(entry.name);
    if (!seen || entry.transferSize > seen.transferSize) {
      downloads.set(entry.name, entry);
    }
  });

  [...downloads.values(), ...requests].forEach((entry) => {
    const url = parseUrl(entry.name);
    if (!url) {
      return;
    }
    const kind = getKind(entry, url);
    weight.requests += 1;
    if (kind === 'api') {
      weight.api_requests += 1;
    }
    if (entry.transferSize > 0) {
      weight[`${kind}_bytes`] += entry.transferSize;
    } else if (entry.encodedBodySize > 0) {
      weight.cached_requests += 1;
    } else {
      // Cross-origin responses without Timing-Allow-Origin report no sizes
      weight.unmeasured_requests += 1;
    }
  });

  weight.total_bytes =
    weight.document_bytes +
    weight.js_bytes +
    weight.css_bytes +
    weight.image_bytes +
    weight.api_bytes +
    weight.other_bytes;

  return weight;
};
