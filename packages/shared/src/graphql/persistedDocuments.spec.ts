import path from 'path';
import { parse } from 'graphql';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const persistedDocuments = require('../../scripts/persistedDocuments');

const { createExtractor, hashDocument, SUBSCRIPTION } = persistedDocuments;

const sharedRoot = path.resolve(__dirname, '../..');

type Replacement = { binding: string; hash: string };

// The build replaces these documents by hash, so the static evaluation has to
// produce exactly the text the code builds at runtime, byte for byte.
describe('persisted documents', () => {
  const { documents, replacements } = createExtractor({
    roots: [path.join(sharedRoot, 'src')],
  }).extract();

  const entries = [...replacements.entries()] as Array<[string, Replacement[]]>;

  // Multipart requests skip hashing, so a reference there runs nothing.
  it('keeps the text of documents that upload files', () => {
    const uploads = [...documents.values()].filter(({ text }) =>
      /\$\w+\s*:\s*\[?\s*(Upload|(Parse|Reimport)OpportunityInput)\b/.test(
        text,
      ),
    );
    const replaced = new Set(
      entries.flatMap(([, list]) => list.map(({ hash }) => hash)),
    );

    expect(uploads.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['UploadContentImage', 'ParseOpportunity']),
    );
    expect(uploads.filter(({ hash }) => replaced.has(hash))).toEqual([]);
  });

  it('resolves the documents the feed and post pages send', () => {
    const names = [...documents.values()].map(({ name }) => name);

    expect(names).toEqual(
      expect.arrayContaining(['Feed', 'AnonymousFeed', 'Post', 'Vote']),
    );
  });

  it.each(
    entries.map(([file, list]) => [path.relative(sharedRoot, file), list]),
  )('matches the runtime text in %s', (file: string, list: Replacement[]) => {
    // eslint-disable-next-line global-require, import/no-dynamic-require, @typescript-eslint/no-var-requires
    const mod = require(path.join(sharedRoot, file));

    list
      .filter(({ binding }) => binding in mod)
      .forEach(({ binding, hash }) => {
        const value = mod[binding];

        expect({ binding, hash: hashDocument(value) }).toEqual({
          binding,
          hash,
        });
        expect(() => parse(value)).not.toThrow();
      });
  });
});

// A document the build cannot replace keeps shipping its full text, in every
// bundle, and the API has to parse it on each request.
describe('GraphQL documents of every package', () => {
  const { unresolved, skipped } = createExtractor().extract();

  it('are top-level consts with one named operation each', () => {
    expect(unresolved).toEqual([]);
    expect(
      skipped.filter(
        ({ reason }: { reason: string }) => reason !== SUBSCRIPTION,
      ),
    ).toEqual([]);
  });
});
