// Sends GraphQL operations by their sha256 hash instead of their text, in the
// automatic persisted queries format (`extensions.persistedQuery`). The API
// resolves the hash from the documents the build registered; anything it does
// not know is retried once with the full text, so it never costs more than
// that extra round trip. Documents replaced at build time by
// `scripts/persistedDocuments.js` arrive here as references and always go by
// hash (a 16 character sha256 prefix the API resolves the same way), since
// their text is no longer in the bundle.

// Kept in sync with `REFERENCE_PREFIX` in `scripts/persistedDocuments.js`.
const REFERENCE_PREFIX = '#persisted:';

// The API never ran an operation that answers with one of these, so a retry
// with the text is safe for mutations too.
const NOT_FOUND_CODES = [
  'PERSISTED_QUERY_NOT_FOUND',
  'MER_ERR_GQL_PERSISTED_QUERY_NOT_FOUND',
];
const NOT_SUPPORTED_CODES = [
  'PERSISTED_QUERY_NOT_SUPPORTED',
  'MER_ERR_GQL_PERSISTED_QUERY_NOT_SUPPORTED',
];
// Mercurius' own messages, sent when the API has no code for them, including
// "Unknown query" for a body with no query when persisted queries are off.
const NOT_FOUND_MESSAGES = ['PersistedQueryNotFound', 'Unknown query'];
const NOT_SUPPORTED_MESSAGES = ['PersistedQueryNotSupported'];
const MISS_MARKERS = [
  ...NOT_FOUND_CODES,
  ...NOT_SUPPORTED_CODES,
  ...NOT_FOUND_MESSAGES,
  ...NOT_SUPPORTED_MESSAGES,
];

// Misses with no hit at all mean the API cannot resolve hashes, so the session
// goes back to sending text instead of paying a round trip per document.
const MAX_MISSES_WITHOUT_HIT = 3;
const STORAGE_KEY = 'dailydev:gqlPersistedQueries';

type GraphQLBody = {
  query?: string;
  variables?: unknown;
  operationName?: string;
  extensions?: Record<string, unknown>;
};

type ResponseError = {
  message?: string;
  code?: string;
  extensions?: { code?: string };
};

// A batch item the API failed before execution is the bare error itself.
type ResponseBody = ({ errors?: ResponseError[] } & ResponseError) | null;

type Miss = 'notFound' | 'notSupported';

type PreparedItem = {
  body: GraphQLBody;
  original: GraphQLBody;
  hash?: string;
  canRetry: boolean;
};

let persistedQueriesEnabled = false;
let isSupported = true;
let hasHit = false;
const missingHashes = new Set<string>();
const hashes = new Map<string, Promise<string | undefined>>();

export const setGqlPersistedQueriesEnabled = (enabled: boolean): void => {
  persistedQueriesEnabled = enabled;
};

export const resetGqlPersistedQueries = (): void => {
  isSupported = true;
  hasHit = false;
  missingHashes.clear();
  hashes.clear();
};

// Same escape hatch as batching, for trying the path before the flag is on.
const getStorageOverride = (): boolean | undefined => {
  if (process.env.NODE_ENV === 'production') {
    return undefined;
  }

  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);

    if (value === '1') {
      return true;
    }

    if (value === '0') {
      return false;
    }
  } catch {
    // storage can throw in private mode
  }

  return undefined;
};

const isEnabled = (): boolean =>
  getStorageOverride() ?? persistedQueriesEnabled;

const parseReference = (query: string): string | undefined => {
  if (!query.startsWith(REFERENCE_PREFIX)) {
    return undefined;
  }

  return query.slice(REFERENCE_PREFIX.length) || undefined;
};

export const isPersistedReference = (query: string): boolean =>
  !!parseReference(query);

const toHex = (buffer: ArrayBuffer): string =>
  Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

// `crypto.subtle` only exists in secure contexts; without it the text is sent.
const hashText = (text: string): Promise<string | undefined> => {
  const cached = hashes.get(text);

  if (cached) {
    return cached;
  }

  const subtle = globalThis.crypto?.subtle;
  const hash = subtle
    ? subtle
        .digest('SHA-256', new TextEncoder().encode(text))
        .then(toHex)
        .catch(() => undefined)
    : Promise.resolve(undefined);

  hashes.set(text, hash);

  return hash;
};

const withHash = (body: GraphQLBody, hash: string) => {
  const { query, ...rest } = body;

  return {
    ...rest,
    extensions: {
      ...body.extensions,
      persistedQuery: { version: 1, sha256Hash: hash },
    },
  };
};

const prepareItem = async (body: GraphQLBody): Promise<PreparedItem> => {
  const { query } = body;

  if (typeof query !== 'string') {
    return { body, original: body, canRetry: false };
  }

  const reference = parseReference(query);

  if (reference) {
    return {
      body: withHash(body, reference),
      original: body,
      hash: reference,
      canRetry: false,
    };
  }

  if (!isEnabled() || !isSupported || /^\s*subscription\b/.test(query)) {
    return { body, original: body, canRetry: false };
  }

  const hash = await hashText(query);

  if (!hash || missingHashes.has(hash)) {
    return { body, original: body, canRetry: false };
  }

  return { body: withHash(body, hash), original: body, hash, canRetry: true };
};

const getMiss = (result: ResponseBody | undefined): Miss | undefined => {
  if (!result || typeof result !== 'object') {
    return undefined;
  }

  const errors = [...(result.errors ?? []), result];
  const matches = (codes: string[], messages: string[]) =>
    errors.some(
      ({ message, code, extensions }) =>
        codes.includes(extensions?.code ?? code ?? '') ||
        messages.includes(message ?? ''),
    );

  if (matches(NOT_SUPPORTED_CODES, NOT_SUPPORTED_MESSAGES)) {
    return 'notSupported';
  }

  if (matches(NOT_FOUND_CODES, NOT_FOUND_MESSAGES)) {
    return 'notFound';
  }

  return undefined;
};

const recordMiss = (item: PreparedItem, miss: Miss) => {
  if (miss === 'notSupported') {
    isSupported = false;

    return;
  }

  if (item.hash) {
    missingHashes.add(item.hash);
  }

  if (!hasHit && missingHashes.size >= MAX_MISSES_WITHOUT_HIT) {
    isSupported = false;
  }
};

const parseBody = (body: BodyInit | null | undefined): unknown => {
  if (typeof body !== 'string' || !body.includes('"query"')) {
    return undefined;
  }

  if (!isEnabled() && !body.includes(REFERENCE_PREFIX)) {
    return undefined;
  }

  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
};

const cloneResponse = (response: Response, text: string): Response =>
  new Response(text, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });

const safeParse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

// Wraps a `fetch` for GraphQL POSTs. With the flag off and no build-time
// references in the body it hands the call straight to `getFetch()`, untouched.
export const createPersistedFetch =
  (getFetch: () => typeof fetch): typeof fetch =>
  async (input, init) => {
    const parsed = parseBody(init?.body);

    if (!parsed || typeof parsed !== 'object') {
      return getFetch()(input, init);
    }

    const isBatch = Array.isArray(parsed);
    const items = await Promise.all(
      (isBatch ? parsed : [parsed]).map((body: GraphQLBody) =>
        prepareItem(body),
      ),
    );

    if (!items.some(({ hash }) => hash)) {
      return getFetch()(input, init);
    }

    const send = (bodies: GraphQLBody[]) =>
      getFetch()(input, {
        ...init,
        body: JSON.stringify(isBatch ? bodies : bodies[0]),
      });

    const response = await send(items.map(({ body }) => body));
    const text = await response.text();

    if (!MISS_MARKERS.some((marker) => text.includes(marker))) {
      hasHit = true;

      return cloneResponse(response, text);
    }

    const result = safeParse(text);
    const results = isBatch ? result : [result];

    if (!Array.isArray(results) || results.length !== items.length) {
      return cloneResponse(response, text);
    }

    const misses = items.flatMap((item, index) => {
      const miss = item.hash
        ? getMiss(results[index] as ResponseBody)
        : undefined;

      return miss ? [{ item, index, miss }] : [];
    });

    if (misses.length < items.filter(({ hash }) => hash).length) {
      hasHit = true;
    }

    misses.forEach(({ item, miss }) => recordMiss(item, miss));

    const retries = misses.filter(({ item }) => item.canRetry);

    if (!retries.length) {
      return cloneResponse(response, text);
    }

    if (!isBatch) {
      return send([items[0].original]);
    }

    const retryResponse = await send(retries.map(({ item }) => item.original));
    const retryResults = retryResponse.ok
      ? safeParse(await retryResponse.text())
      : undefined;

    if (
      !Array.isArray(retryResults) ||
      retryResults.length !== retries.length
    ) {
      return send(items.map(({ original }) => original));
    }

    const merged = [...results];
    retries.forEach(({ index }, retryIndex) => {
      merged[index] = retryResults[retryIndex];
    });

    return cloneResponse(response, JSON.stringify(merged));
  };

// Resolves `fetch` on every call, like the batch transport and `lib/user.ts`
// did before it.
export const persistedFetch = createPersistedFetch(() => globalThis.fetch);
