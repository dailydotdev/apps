import type {
  Browser,
  BrowserContextOptions,
  Response,
} from '@playwright/test';

export type Bytes = { wire: number; raw: number; count: number };

export type Kind =
  | 'js'
  | 'css'
  | 'image'
  | 'font'
  | 'api'
  | 'document'
  | 'other';

export type LoadRecord = {
  url: string;
  viewport: string;
  loggedIn?: boolean;
  requests: number;
  firstParty: Record<Kind, Bytes>;
  thirdParty: Record<Kind, Bytes>;
  operations: Record<string, number>;
  scripts: Record<string, { wire: number; raw: number }>;
  oversizedImages: OversizedImage[];
};

export type OversizedImage = {
  src: string;
  naturalWidth: number;
  neededWidth: number;
  wire: number;
};

// Twice the pixels the screen draws, and at least 200 more: a srcset step
// can legitimately overshoot by up to one allowlisted width.
const OVERSIZE_FACTOR = 2;
const OVERSIZE_MIN_EXTRA = 200;

export type Viewport = {
  name: string;
  options: BrowserContextOptions;
};

// The page-weight record's fixed set: a common laptop at 1x, a 1080p screen
// at 2x and a phone at 3x.
export const VIEWPORTS: Viewport[] = [
  {
    name: '1440x900@1',
    options: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  },
  {
    name: '1920x1080@2',
    options: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 },
  },
  {
    name: '390x844@3',
    options: {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    },
  },
];

const KINDS: Kind[] = [
  'js',
  'css',
  'image',
  'font',
  'api',
  'document',
  'other',
];

const emptyTotals = (): Record<Kind, Bytes> =>
  Object.fromEntries(
    KINDS.map((kind) => [kind, { wire: 0, raw: 0, count: 0 }]),
  ) as Record<Kind, Bytes>;

const FIRST_PARTY_HOST = /(^|\.)daily\.dev$/;
const OPERATION_NAME = /(?:query|mutation|subscription)\s+(\w+)/;

const kindOf = (response: Response): Kind => {
  const { pathname, hostname } = new URL(response.url());
  if (hostname.startsWith('api.')) {
    return 'api';
  }
  switch (response.request().resourceType()) {
    case 'script':
      return 'js';
    case 'stylesheet':
      return 'css';
    case 'image':
      return 'image';
    case 'font':
      return 'font';
    case 'document':
      return 'document';
    default:
      // Next.js preloads and prefetches chunks with <link>, which Chrome
      // reports as "other".
      return /\.js$/.test(pathname) ? 'js' : 'other';
  }
};

// The deployment id query differs between deployments of the same files.
const fileKey = (url: string): string => url.replace(/\?dpl=[\w-]+$/, '');

type Documents = Record<string, string>;

// Operations go out by hash; the webapp serves the texts behind the hashes.
export const loadOperationNames = async (
  baseUrl: string,
): Promise<Record<string, string>> => {
  try {
    const response = await fetch(
      `${baseUrl}/app/assets/persisted-documents.json`,
    );
    if (!response.ok) {
      return {};
    }
    const documents = (await response.json()) as Documents;
    return Object.fromEntries(
      Object.entries(documents).map(([hash, text]) => [
        hash,
        text.match(OPERATION_NAME)?.[1] ?? hash,
      ]),
    );
  } catch {
    return {};
  }
};

type GraphQLBody = {
  operationName?: string;
  query?: string;
  extensions?: { persistedQuery?: { sha256Hash?: string } };
};

const operationsOf = (
  body: GraphQLBody | GraphQLBody[],
  names: Record<string, string>,
): string[] =>
  (Array.isArray(body) ? body : [body]).map((item) => {
    const hash = item.extensions?.persistedQuery?.sha256Hash;
    return (
      item.operationName ??
      item.query?.match(OPERATION_NAME)?.[1] ??
      (hash && (names[hash] ?? names[hash.slice(0, 16)] ?? hash)) ??
      'unknown'
    );
  });

type MeasureOptions = {
  browser: Browser;
  url: string;
  viewport: Viewport;
  storageState?: BrowserContextOptions['storageState'];
  // The anonymous id experiments are assigned by; the same id on both sides
  // of a diff gets the same variants.
  deviceId?: string;
  operationNames: Record<string, string>;
  // Next.js prefetches (and runs) the chunks of routes linked from the page
  // several seconds after it settles, so a load lasts at least minMs and then
  // until the network has been quiet.
  minMs?: number;
  quietMs?: number;
  maxMs?: number;
};

export const measureLoad = async ({
  browser,
  url,
  viewport,
  storageState,
  deviceId,
  operationNames,
  minMs = 15000,
  quietMs = 3000,
  maxMs = 40000,
}: MeasureOptions): Promise<LoadRecord> => {
  const context = await browser.newContext({
    ...viewport.options,
    storageState,
  });
  if (deviceId) {
    await context.addCookies([
      { name: 'da2', value: deviceId, domain: '.daily.dev', path: '/' },
    ]);
  }
  const page = await context.newPage();
  const record: LoadRecord = {
    url,
    viewport: viewport.name,
    requests: 0,
    firstParty: emptyTotals(),
    thirdParty: emptyTotals(),
    operations: {},
    scripts: {},
    oversizedImages: [],
  };

  let lastActivity = Date.now();
  const touch = () => {
    lastActivity = Date.now();
  };
  page.on('requestfinished', touch);
  page.on('requestfailed', touch);

  page.on('request', (request) => {
    record.requests += 1;
    touch();
    const { hostname, pathname } = new URL(request.url());
    if (
      request.method() !== 'POST' ||
      !hostname.startsWith('api.') ||
      !pathname.startsWith('/graphql')
    ) {
      return;
    }
    try {
      const body = request.postDataJSON() as GraphQLBody | GraphQLBody[];
      operationsOf(body, operationNames).forEach((name) => {
        record.operations[name] = (record.operations[name] ?? 0) + 1;
      });
    } catch {
      // Multipart uploads are not part of a page load.
    }
  });

  type Entry = { kind: Kind; firstParty: boolean; wire: number; raw: number };
  const files = new Map<string, Promise<Entry | undefined>>();
  page.on('response', (response) => {
    if (response.status() >= 300 || response.status() < 200) {
      return;
    }
    const kind = kindOf(response);
    // GraphQL responses are distinct even on the same URL.
    const key =
      kind === 'api'
        ? `${response.url()}#${files.size}`
        : fileKey(response.url());
    if (files.has(key)) {
      return;
    }
    files.set(
      key,
      (async () => {
        const [sizes, body] = await Promise.all([
          response.request().sizes(),
          response.body().catch(() => undefined),
        ]);
        // Chrome keeps no body for prefetches, so those are downloaded again.
        const raw =
          body?.length ||
          (await context.request
            .get(response.url())
            .then(async (refetched) => (await refetched.body()).length)
            .catch(() => 0));
        return {
          kind,
          firstParty: FIRST_PARTY_HOST.test(new URL(key).hostname),
          wire: sizes.responseBodySize,
          raw,
        };
      })().catch(() => undefined),
    );
  });

  const start = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  // Long-lived connections (ads, analytics beacons) can keep a request open,
  // so quiet means no new request or response, not zero in flight.
  while (
    Date.now() - start < maxMs &&
    (Date.now() - start < minMs || Date.now() - lastActivity < quietMs)
  ) {
    await page.waitForTimeout(250);
  }
  record.oversizedImages = await page.evaluate(
    ({ factor, minExtra }) =>
      Array.from(document.images)
        .filter((image) => image.complete && image.naturalWidth > 0)
        .map((image) => {
          const neededWidth = Math.ceil(
            image.getBoundingClientRect().width * window.devicePixelRatio,
          );
          const [entry] = performance.getEntriesByName(
            image.currentSrc,
          ) as PerformanceResourceTiming[];
          return {
            src: image.currentSrc,
            naturalWidth: image.naturalWidth,
            neededWidth,
            wire: entry?.encodedBodySize ?? 0,
          };
        })
        .filter(
          ({ naturalWidth, neededWidth }) =>
            neededWidth > 0 &&
            naturalWidth > neededWidth * factor &&
            naturalWidth - neededWidth > minExtra,
        ),
    { factor: OVERSIZE_FACTOR, minExtra: OVERSIZE_MIN_EXTRA },
  );
  await Promise.all(
    [...files].map(async ([key, pendingEntry]) => {
      const entry = await pendingEntry;
      if (!entry) {
        return;
      }
      const { kind } = entry;
      const totals = entry.firstParty ? record.firstParty : record.thirdParty;
      totals[kind].wire += entry.wire;
      totals[kind].raw += entry.raw;
      totals[kind].count += 1;
      if (entry.firstParty && kind === 'js') {
        record.scripts[new URL(key).pathname] = {
          wire: entry.wire,
          raw: entry.raw,
        };
      }
    }),
  );
  await context.close();

  return record;
};
