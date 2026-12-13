import { createHash, webcrypto } from 'crypto';
import { TextEncoder } from 'util';
import nock from 'nock';
import { Response as NodeResponse } from 'node-fetch';
import { gqlClient } from './common';
import { gqlBatchRequest, setGqlBatchingEnabled } from './batch';
import {
  createPersistedFetch,
  resetGqlPersistedQueries,
} from './persistedQueries';

const QUERY_A = `query A {
  a
}`;
const QUERY_B = `query B {
  b
}`;
const MUTATION = `mutation Vote($id: ID!) {
  vote(id: $id) {
    _
  }
}`;

const apiUrl = 'http://localhost:3000';
const sha256 = (text: string) =>
  createHash('sha256').update(text, 'utf8').digest('hex');
const persisted = (text: string) => ({
  extensions: { persistedQuery: { version: 1, sha256Hash: sha256(text) } },
});
const notFound = {
  data: null,
  errors: [
    {
      message: 'PersistedQueryNotFound',
      extensions: { code: 'PERSISTED_QUERY_NOT_FOUND' },
    },
  ],
};
// What the API answers today, with no persisted query support, to a body
// without a query.
const unknownQuery = { errors: [{ message: 'Unknown query' }] };
// And inside a batch, where the item is the bare error.
const unknownBatchItem = {
  code: 'MER_ERR_GQL_PERSISTED_QUERY_NOT_FOUND',
  name: 'FastifyError',
  statusCode: 400,
  message: 'Unknown query',
};

let bodies: unknown[] = [];

const recordBody = (body: unknown): boolean => {
  bodies.push(body);

  return true;
};

beforeAll(() => {
  // jsdom has neither; browsers and Node do.
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
  Object.defineProperty(globalThis, 'TextEncoder', {
    value: TextEncoder,
    configurable: true,
  });
  Object.defineProperty(globalThis, 'Response', {
    value: NodeResponse,
    configurable: true,
  });
});

beforeEach(() => {
  nock.cleanAll();
  bodies = [];
  resetGqlPersistedQueries();
  setGqlBatchingEnabled(false);
});

afterEach(() => {
  setGqlBatchingEnabled(false);
});

describe('persisted queries', () => {
  it('sends only the hash', async () => {
    nock(apiUrl)
      .post('/graphql', recordBody)
      .reply(200, { data: { a: 1 } });

    await expect(gqlClient.request(QUERY_A)).resolves.toEqual({ a: 1 });
    expect(bodies).toEqual([persisted(QUERY_A)]);
  });

  it('retries a mutation once with its text when the hash is unknown', async () => {
    nock(apiUrl)
      .post('/graphql', recordBody)
      .reply(200, notFound)
      .post('/graphql', recordBody)
      .reply(200, { data: { vote: { _: true } } });

    await expect(gqlClient.request(MUTATION, { id: 'p1' })).resolves.toEqual({
      vote: { _: true },
    });
    expect(bodies).toEqual([
      { variables: { id: 'p1' }, ...persisted(MUTATION) },
      { query: MUTATION, variables: { id: 'p1' } },
    ]);
  });

  it('falls back to text against an API without persisted queries', async () => {
    nock(apiUrl)
      .post('/graphql', recordBody)
      .reply(200, unknownQuery)
      .post('/graphql', recordBody)
      .reply(200, { data: { a: 1 } })
      .post('/graphql', recordBody)
      .reply(200, { data: { a: 2 } });

    await expect(gqlClient.request(QUERY_A)).resolves.toEqual({ a: 1 });
    await expect(gqlClient.request(QUERY_A)).resolves.toEqual({ a: 2 });
    // The second call knows the hash is missing and sends the text directly.
    expect(bodies).toEqual([
      persisted(QUERY_A),
      { query: QUERY_A },
      { query: QUERY_A },
    ]);
  });

  it('keeps real errors from the API as they are', async () => {
    const forbidden = {
      data: null,
      errors: [{ message: 'Forbidden', extensions: { code: 'FORBIDDEN' } }],
    };
    nock(apiUrl).post('/graphql', recordBody).reply(200, forbidden);

    await expect(gqlClient.request(QUERY_A)).rejects.toMatchObject({
      response: { errors: forbidden.errors },
    });
    expect(bodies).toHaveLength(1);
  });

  it('retries only the batch items the API did not know', async () => {
    setGqlBatchingEnabled(true);
    nock(apiUrl)
      .post('/graphql', recordBody)
      .reply(200, [{ data: { a: 1 } }, notFound])
      .post('/graphql', recordBody)
      .reply(200, [{ data: { b: 2 } }]);

    const [first, second] = await Promise.all([
      gqlBatchRequest(QUERY_A),
      gqlBatchRequest(QUERY_B),
    ]);

    expect(first).toEqual({ a: 1 });
    expect(second).toEqual({ b: 2 });
    expect(bodies).toEqual([
      [
        { operationName: 'A', ...persisted(QUERY_A) },
        { operationName: 'B', ...persisted(QUERY_B) },
      ],
      [{ query: QUERY_B, operationName: 'B' }],
    ]);
  });

  it('retries batch items the API answers with a bare error', async () => {
    setGqlBatchingEnabled(true);
    nock(apiUrl)
      .post('/graphql', recordBody)
      .reply(200, [unknownBatchItem, { data: { b: 2 } }])
      .post('/graphql', recordBody)
      .reply(200, [{ data: { a: 1 } }]);

    const results = await Promise.all([
      gqlBatchRequest(QUERY_A),
      gqlBatchRequest(QUERY_B),
    ]);

    expect(results).toEqual([{ a: 1 }, { b: 2 }]);
    expect(bodies[1]).toEqual([{ query: QUERY_A, operationName: 'A' }]);
  });

  it('stops hashing for the session when the API does not support it', async () => {
    nock(apiUrl)
      .post('/graphql', recordBody)
      .reply(200, {
        data: null,
        errors: [{ message: 'PersistedQueryNotSupported' }],
      })
      .post('/graphql', recordBody)
      .reply(200, { data: { a: 1 } })
      .post('/graphql', recordBody)
      .reply(200, { data: { b: 2 } });

    await gqlClient.request(QUERY_A);
    await gqlClient.request(QUERY_B);

    expect(bodies).toEqual([
      persisted(QUERY_A),
      { query: QUERY_A },
      { query: QUERY_B },
    ]);
  });

  it('stops hashing after repeated misses without a single hit', async () => {
    const queries = ['query C { c }', 'query D { d }', 'query E { e }'];
    const scope = nock(apiUrl);
    queries.forEach(() => {
      scope
        .post('/graphql', recordBody)
        .reply(200, unknownQuery)
        .post('/graphql', recordBody)
        .reply(200, { data: { ok: true } });
    });
    scope.post('/graphql', recordBody).reply(200, { data: { a: 1 } });

    // eslint-disable-next-line no-restricted-syntax
    for (const query of queries) {
      // eslint-disable-next-line no-await-in-loop
      await gqlClient.request(query);
    }
    await gqlClient.request(QUERY_A);

    expect(bodies.at(-1)).toEqual({ query: QUERY_A });
  });

  it('never hashes subscriptions', async () => {
    const subscription = 'subscription S { s }';
    nock(apiUrl)
      .post('/graphql', recordBody)
      .reply(200, { data: { s: 1 } });

    await gqlClient.request(subscription);

    expect(bodies).toEqual([{ query: subscription }]);
  });

  describe('build-time references', () => {
    const id = sha256(QUERY_A).slice(0, 16);
    const reference = `#persisted:${id}`;
    const byId = {
      extensions: { persistedQuery: { version: 1, sha256Hash: id } },
    };

    it('sends a reference by hash', async () => {
      nock(apiUrl)
        .post('/graphql', recordBody)
        .reply(200, { data: { a: 1 } });

      await expect(gqlClient.request(reference)).resolves.toEqual({ a: 1 });
      expect(bodies).toEqual([byId]);
    });

    it('surfaces an unknown reference as an error, with no text to retry', async () => {
      nock(apiUrl).post('/graphql', recordBody).reply(200, notFound);

      await expect(gqlClient.request(reference)).rejects.toMatchObject({
        response: { errors: notFound.errors },
      });
      expect(bodies).toHaveLength(1);
    });

    describe('with the texts the build ships', () => {
      const textsUrl = `${apiUrl}/persisted-documents.json`;

      beforeEach(() => {
        process.env.PERSISTED_DOCUMENTS_URL = textsUrl;
      });

      afterEach(() => {
        delete process.env.PERSISTED_DOCUMENTS_URL;
      });

      it('retries an unknown reference with its text and keeps sending it', async () => {
        nock(apiUrl)
          .post('/graphql', recordBody)
          .reply(200, notFound)
          .get('/persisted-documents.json')
          .reply(200, { [id]: QUERY_A })
          .post('/graphql', recordBody)
          .reply(200, { data: { a: 1 } })
          .post('/graphql', recordBody)
          .reply(200, { data: { a: 2 } });

        await expect(gqlClient.request(reference)).resolves.toEqual({ a: 1 });
        await expect(gqlClient.request(reference)).resolves.toEqual({ a: 2 });
        expect(bodies).toEqual([byId, { query: QUERY_A }, { query: QUERY_A }]);
      });

      it('retries an unknown reference inside a batch', async () => {
        setGqlBatchingEnabled(true);
        nock(apiUrl)
          .post('/graphql', recordBody)
          .reply(200, [unknownBatchItem, { data: { b: 2 } }])
          .get('/persisted-documents.json')
          .reply(200, { [id]: QUERY_A })
          .post('/graphql', recordBody)
          .reply(200, [{ data: { a: 1 } }]);

        const results = await Promise.all([
          gqlBatchRequest(reference),
          gqlBatchRequest(QUERY_B),
        ]);

        expect(results).toEqual([{ a: 1 }, { b: 2 }]);
        expect(bodies[1]).toEqual([{ query: QUERY_A }]);
      });

      it('resends a known reference by hash when the batch retry fails', async () => {
        setGqlBatchingEnabled(true);
        const idB = sha256(QUERY_B).slice(0, 16);
        nock(apiUrl)
          .post('/graphql', recordBody)
          .reply(200, [{ data: { a: 1 } }, notFound])
          .get('/persisted-documents.json')
          .reply(200, { [idB]: QUERY_B })
          .post('/graphql', recordBody)
          .reply(502)
          .post('/graphql', recordBody)
          .reply(200, [{ data: { a: 1 } }, { data: { b: 2 } }]);

        const results = await Promise.all([
          gqlBatchRequest(reference),
          gqlBatchRequest(`#persisted:${idB}`),
        ]);

        expect(results).toEqual([{ a: 1 }, { b: 2 }]);
        expect(bodies[2]).toEqual([byId, { query: QUERY_B }]);
      });

      it('surfaces the error when the texts cannot be loaded', async () => {
        nock(apiUrl)
          .post('/graphql', recordBody)
          .reply(200, notFound)
          .get('/persisted-documents.json')
          .reply(500);

        await expect(gqlClient.request(reference)).rejects.toMatchObject({
          response: { errors: notFound.errors },
        });
        expect(bodies).toHaveLength(1);
      });
    });

    describe('in a request with a file', () => {
      const textsUrl = `${apiUrl}/persisted-documents.json`;
      const send = jest.fn().mockResolvedValue(undefined);
      const persistedFetch = createPersistedFetch(() => send);
      const upload = (query: string) => {
        const body = new FormData();
        body.append('operations', JSON.stringify({ query, variables: {} }));
        body.append('map', '{"0":["variables.file"]}');
        body.append('0', new Blob(['file']));

        return persistedFetch(`${apiUrl}/graphql`, { method: 'POST', body });
      };
      const sentOperations = () =>
        JSON.parse(send.mock.calls[0][1].body.get('operations'));

      beforeEach(() => {
        send.mockClear();
        process.env.PERSISTED_DOCUMENTS_URL = textsUrl;
      });

      afterEach(() => {
        delete process.env.PERSISTED_DOCUMENTS_URL;
      });

      it('sends the text of a reference', async () => {
        nock(apiUrl)
          .get('/persisted-documents.json')
          .reply(200, { [id]: QUERY_A });

        await upload(reference);

        expect(sentOperations()).toEqual({ query: QUERY_A, variables: {} });
        expect([...send.mock.calls[0][1].body.keys()]).toEqual([
          'operations',
          'map',
          '0',
        ]);
      });

      it('leaves a document that kept its text alone', async () => {
        await upload(MUTATION);

        expect(sentOperations()).toEqual({ query: MUTATION, variables: {} });
      });

      it('fails instead of sending a reference the API would not run', async () => {
        nock(apiUrl).get('/persisted-documents.json').reply(500);

        await expect(upload(reference)).rejects.toThrow(
          'Could not load the GraphQL document of an upload',
        );
        expect(send).not.toHaveBeenCalled();
      });
    });

    it('sends references by hash inside a batch', async () => {
      setGqlBatchingEnabled(true);
      nock(apiUrl)
        .post('/graphql', recordBody)
        .reply(200, [{ data: { a: 1 } }, { data: { b: 2 } }]);

      await Promise.all([gqlBatchRequest(reference), gqlBatchRequest(QUERY_B)]);

      expect(bodies).toEqual([
        [byId, { operationName: 'B', ...persisted(QUERY_B) }],
      ]);
    });
  });
});
