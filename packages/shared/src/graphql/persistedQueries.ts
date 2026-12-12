// Sends GraphQL operations by their sha256 hash instead of their text, in the
// automatic persisted queries format (`extensions.persistedQuery`). The API
// resolves the hash from the documents the build registered; anything it does
// not know is retried once with the full text, so it never costs more than
// that extra round trip. Documents replaced at build time by
// `scripts/persistedDocuments.js` arrive here as references and go by hash (a
// 16 character sha256 prefix the API resolves the same way), since their text
// is no longer in the bundle. The build ships that text as a separate file,
// fetched only when the API does not know a reference.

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
// "Unknown query" for a body with no query from an API without persisted
// queries.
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
  isReference?: boolean;
  canRetry: boolean;
};

let isSupported = true;
let hasHit = false;
const missingHashes = new Set<string>();
const hashes = new Map<string, Promise<string | undefined>>();

let referenceTexts: Promise<Record<string, string>> | undefined;

export const resetGqlPersistedQueries = (): void => {
  isSupported = true;
  hasHit = false;
  missingHashes.clear();
  hashes.clear();
  referenceTexts = undefined;
};

// A failed download is not kept, so the next miss tries again.
const loadReferenceTexts = (): Promise<Record<string, string>> => {
  const url = process.env.PERSISTED_DOCUMENTS_URL;

  if (!url) {
    return Promise.resolve({});
  }

  if (!referenceTexts) {
    referenceTexts = globalThis
      .fetch(url)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`${response.status} from ${url}`);
        }

        return response.json();
      })
      .catch(() => {
        referenceTexts = undefined;

        return {};
      });
  }

  return referenceTexts;
};

const withReferenceText = async (
  body: GraphQLBody,
  reference: string,
): Promise<GraphQLBody | undefined> => {
  const text = (await loadReferenceTexts())[reference];

  return text ? { ...body, query: text } : undefined;
};

// Only pages hash: server rendering keeps sending the text.
const canHash = (): boolean => typeof window !== 'undefined' && isSupported;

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
    const withText =
      !isSupported || missingHashes.has(reference)
        ? await withReferenceText(body, reference)
        : undefined;

    if (withText) {
      return { body: withText, original: withText, canRetry: false };
    }

    return {
      body: withHash(body, reference),
      original: body,
      hash: reference,
      isReference: true,
      canRetry: false,
    };
  }

  if (!canHash() || /^\s*subscription\b/.test(query)) {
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

// A request with a file goes as multipart form data, which is never sent by
// hash, so a reference in it gets its text back before it leaves.
const withFormTexts = async (form: FormData): Promise<void> => {
  const operations = form.get('operations');
  const parsed =
    typeof operations === 'string' ? safeParse(operations) : undefined;

  if (!parsed || typeof parsed !== 'object') {
    return;
  }

  const sources: GraphQLBody[] = Array.isArray(parsed) ? parsed : [parsed];
  const bodies = await Promise.all(
    sources.map(async (source) => {
      const reference =
        typeof source?.query === 'string'
          ? parseReference(source.query)
          : undefined;

      if (!reference) {
        return source;
      }

      const withText = await withReferenceText(source, reference);

      if (!withText) {
        throw new Error('Could not load the GraphQL document of an upload');
      }

      return withText;
    }),
  );

  if (bodies.some((body, index) => body !== sources[index])) {
    form.set(
      'operations',
      JSON.stringify(Array.isArray(parsed) ? bodies : bodies[0]),
    );
  }
};

// Wraps a `fetch` for GraphQL POSTs. A body with nothing to send by hash goes
// straight to `getFetch()`, untouched.
export const createPersistedFetch =
  (getFetch: () => typeof fetch): typeof fetch =>
  async (input, init) => {
    if (typeof FormData !== 'undefined' && init?.body instanceof FormData) {
      await withFormTexts(init.body);

      return getFetch()(input, init);
    }

    const parsed = parseBody(init?.body);

    if (!parsed || typeof parsed !== 'object') {
      return getFetch()(input, init);
    }

    const isBatch = Array.isArray(parsed);
    const sources: GraphQLBody[] = isBatch ? parsed : [parsed];
    const items = await Promise.all(sources.map(prepareItem));

    if (items.every(({ body }, index) => body === sources[index])) {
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

    await Promise.all(
      misses
        .filter(({ item }) => item.isReference)
        .map(async ({ item }) => {
          const withText = await withReferenceText(
            item.original,
            item.hash as string,
          );

          if (withText) {
            Object.assign(item, { original: withText, canRetry: true });
          }
        }),
    );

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
      return send(
        items.map((item) =>
          item.isReference && !item.canRetry ? item.body : item.original,
        ),
      );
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
