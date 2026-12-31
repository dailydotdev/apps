// eslint-disable-next-line no-restricted-imports -- compared against ours
import { GraphQLClient as LibraryClient } from 'graphql-request';
import { GraphQLClient } from './graphqlRequest';

const file = new File(['a'], 'a.png', { type: 'image/png' });
const other = new File(['b'], 'b.png', { type: 'image/png' });

const describeBody = (body: unknown): unknown =>
  body instanceof FormData ? [...body.entries()] : body;

const send = async (
  Client: typeof GraphQLClient | typeof LibraryClient,
  variables: unknown,
  headers: HeadersInit | undefined,
  answer: { body: string; status?: number; type?: string },
) => {
  const fetchMock = jest.fn().mockImplementation(async () => ({
    ok: (answer.status ?? 200) < 400,
    status: answer.status ?? 200,
    headers: new Headers({ 'Content-Type': answer.type ?? 'application/json' }),
    json: async () => JSON.parse(answer.body),
    text: async () => answer.body,
  }));
  const client = new (Client as typeof GraphQLClient)('https://api/graphql', {
    credentials: 'include',
    fetch: fetchMock,
  });
  client.setHeader('x-daily-client', 'webapp');
  const result = await client
    .request('query A { a }', variables as never, headers as never)
    .catch((error) => ({
      message: error.message,
      request: error.request,
      errors: error.response.errors,
      error: error.response.error,
      status: error.response.status,
    }));
  const [url, { body, ...options }] = fetchMock.mock.calls[0];

  return { result, url, options, body: describeBody(body) };
};

const ok = { body: '{"data":{"a":1}}' };

// The browser gets our client instead of the library, which the server keeps.
describe('graphqlRequest', () => {
  it.each([
    ['no variables', undefined, undefined, ok],
    ['variables', { a: 1, b: [null, { c: undefined }] }, undefined, ok],
    ['headers', {}, { requestKey: 'k' }, ok],
    ['header list', {}, [['a', 'b']], ok],
    ['a file', { data: { image: file, id: 1 } }, undefined, ok],
    ['files', { list: [file, other], again: file }, undefined, ok],
    ['an error', {}, undefined, { body: '{"errors":[{"message":"no"}]}' }],
    ['partial data', {}, undefined, { body: '{"data":{},"errors":[]}' }],
    ['no data', {}, undefined, { body: '{"data":null}' }],
    ['a failure', {}, undefined, { body: '{"data":{"a":1}}', status: 500 }],
    ['text', {}, undefined, { body: 'down', status: 502, type: 'text/html' }],
  ])(
    'should act like the library with %s',
    async (_, vars, headers, answer) => {
      const args = [vars, headers as HeadersInit | undefined, answer] as const;

      expect(await send(GraphQLClient, ...args)).toEqual(
        await send(LibraryClient, ...args),
      );
    },
  );
});
