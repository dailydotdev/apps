/* eslint-disable @typescript-eslint/no-var-requires, no-console */
// Fails a build that swapped its GraphQL documents for references but still
// carries the text of one in a client chunk: the loader missed the file, or
// something kept the text alive next to its reference.
// Usage: node checkPersistedBundle.js <directory of client chunks>
const fs = require('fs');
const path = require('path');
const { createExtractor } = require('./persistedDocuments');

const listChunks = (dir, files = []) => {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      listChunks(fullPath, files);
    } else if (entry.name.endsWith('.js')) {
      files.push(fullPath);
    }
  });

  return files;
};

const findLeaks = ({ documents, chunksDir }) => {
  const names = [...documents.values()]
    .filter(({ keepsText }) => !keepsText)
    .map(({ type, name }) => `${type}\\s+${name}`);
  const pattern = new RegExp(`\\b(?:${names.join('|')})\\s*[({]`, 'g');

  return listChunks(chunksDir).flatMap((file) =>
    [...new Set(fs.readFileSync(file, 'utf8').match(pattern) ?? [])].map(
      (match) => ({
        file: path.relative(chunksDir, file),
        operation: match.replace(/\s*[({]$/, '').replace(/\s+/g, ' '),
      }),
    ),
  );
};

module.exports = { findLeaks };

if (require.main === module) {
  const chunksDir = path.resolve(process.argv[2] ?? '');

  if (!process.env.PERSISTED_QUERIES_SECRET) {
    console.log('Persisted bundle check: the build keeps the text, skipping');
    process.exit(0);
  }

  const { documents } = createExtractor().extract();
  const leaks = findLeaks({ documents, chunksDir });

  if (leaks.length) {
    console.error(
      `Persisted bundle check: documents still shipping their text: ${leaks.length}`,
    );
    leaks.forEach(({ file, operation }) => {
      console.error(`  ${operation} in ${file}`);
    });
    process.exit(1);
  }

  console.log(
    `Persisted bundle check: none of the ${documents.size} documents ship their text`,
  );
}
