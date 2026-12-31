/* eslint-disable max-classes-per-file -- the client and the error it throws */
type Headers = Record<string, string>;

interface GraphQLResponse<T> {
  data?: T;
  errors?: { message: string }[];
  error?: string;
  status: number;
  headers: Response['headers'];
}

interface GraphQLRequest {
  query: string;
  variables?: unknown;
}

const toPlainHeaders = (headers?: HeadersInit): Headers => {
  if (Array.isArray(headers) || headers instanceof globalThis.Headers) {
    return Object.fromEntries(headers);
  }

  return headers ?? {};
};

// Sets every file in the variables to null, as the multipart spec asks, and
// lists where each one was.
const takeFiles = (
  value: unknown,
  path: string,
  files: Map<Blob, string[]>,
): unknown => {
  if (value instanceof Blob) {
    files.set(value, [...(files.get(value) ?? []), path]);
    return null;
  }

  if (Array.isArray(value) || value instanceof FileList) {
    return Array.from(value, (item, index) =>
      takeFiles(item, `${path}.${index}`, files),
    );
  }

  if (value?.constructor === Object) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        takeFiles(item, `${path}.${key}`, files),
      ]),
    );
  }

  return value;
};

// https://github.com/jaydenseric/graphql-multipart-request-spec
const getBody = ({ query, variables }: GraphQLRequest): string | FormData => {
  const files = new Map<Blob, string[]>();
  const operations = JSON.stringify({
    query,
    variables: takeFiles(variables, 'variables', files),
  });

  if (!files.size) {
    return operations;
  }

  const form = new FormData();
  form.append('operations', operations);
  form.append(
    'map',
    JSON.stringify(
      Object.fromEntries(
        Array.from(files.values(), (paths, index) => [index + 1, paths]),
      ),
    ),
  );
  Array.from(files.keys()).forEach((file, index) =>
    form.append(`${index + 1}`, file),
  );
  return form;
};

export class ClientError extends Error {
  constructor(
    public response: GraphQLResponse<unknown>,
    public request: GraphQLRequest,
  ) {
    super(
      `${
        response.errors?.[0]?.message ??
        `GraphQL Error (Code: ${response.status})`
      }: ${JSON.stringify({ response, request })}`,
    );
  }
}

/**
 * What the browser gets for `graphql-request` (aliased in next.config.ts): the
 * parts we use, for documents that are strings.
 */
export class GraphQLClient {
  constructor(
    private url: string,
    private options: RequestInit & { fetch: typeof fetch },
  ) {}

  async request<T>(
    query: string,
    variables?: unknown,
    requestHeaders?: HeadersInit,
  ): Promise<T | undefined> {
    const { fetch: send, headers, ...options } = this.options;
    const body = getBody({ query, variables });
    const response = await send(this.url, {
      method: 'POST',
      headers: {
        ...(typeof body === 'string' && { 'Content-Type': 'application/json' }),
        ...toPlainHeaders(headers),
        ...toPlainHeaders(requestHeaders),
      },
      body,
      ...options,
    });
    const isJson = response.headers
      .get('Content-Type')
      ?.startsWith('application/json');
    const result = isJson
      ? await response.json()
      : { error: await response.text() };

    if (!response.ok || result.errors || !result.data) {
      throw new ClientError(
        { ...result, status: response.status, headers: response.headers },
        { query, variables },
      );
    }

    return result.data;
  }

  setHeader(name: string, value: string): this {
    this.options.headers = {
      ...toPlainHeaders(this.options.headers),
      [name]: value,
    };
    return this;
  }
}

export const gql = (
  chunks: TemplateStringsArray,
  ...variables: unknown[]
): string =>
  chunks.reduce(
    (query, chunk, index) => `${query}${chunk}${variables[index] ?? ''}`,
    '',
  );
