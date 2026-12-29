/* eslint-disable @typescript-eslint/no-var-requires, no-console */
// Registers every GraphQL document the clients send with the API, so it can
// resolve them by hash. Runs before the webapp build and the extension release.
// The API only stores documents that validate against its schema and never
// deletes one, so clients of older builds keep working.
//
// Without PERSISTED_QUERIES_SECRET it does nothing and the build keeps the
// text. With it the webapp build swaps the text for references, and a document
// the API does not know would break the client, so a failure here fails the
// build.
const { createExtractor, toManifest } = require('./persistedDocuments');

const CHUNK_SIZE = 1000;

const getUrl = () => {
  if (process.env.PERSISTED_QUERIES_URL) {
    return process.env.PERSISTED_QUERIES_URL;
  }

  if (process.env.NEXT_PUBLIC_API_URL) {
    return `${process.env.NEXT_PUBLIC_API_URL}/persisted-queries`;
  }

  return undefined;
};

const register = async ({ url, secret, documents }) => {
  const entries = Object.entries(documents);
  let registered = 0;

  for (let start = 0; start < entries.length; start += CHUNK_SIZE) {
    // eslint-disable-next-line no-await-in-loop
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${secret}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        documents: Object.fromEntries(entries.slice(start, start + CHUNK_SIZE)),
      }),
    });
    // eslint-disable-next-line no-await-in-loop
    const body = await response.text();

    if (!response.ok) {
      throw new Error(`${response.status} from ${url}: ${body}`);
    }

    registered += JSON.parse(body).registered;
  }

  return registered;
};

const main = async () => {
  const secret = process.env.PERSISTED_QUERIES_SECRET;
  const url = getUrl();

  if (!secret) {
    console.log('Persisted documents: no secret, skipping');

    return;
  }

  if (!url) {
    throw new Error(
      'PERSISTED_QUERIES_SECRET needs an API URL to register the documents',
    );
  }

  const documents = toManifest(createExtractor().extract().documents);
  const total = Object.keys(documents).length;

  const registered = await register({ url, secret, documents });

  console.log(`Persisted documents: ${registered} new of ${total} registered`);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
