/* eslint-disable @typescript-eslint/no-var-requires */
// Webpack loader that swaps every persistable GraphQL document for its
// `#persisted:` reference, so the client bundle carries hashes instead of
// query text. Only for production client builds: the extraction runs once per
// build and is not refreshed while watching.
const { applyReplacements, createExtractor } = require('./persistedDocuments');

let extraction;

module.exports = function persistedDocumentsLoader(source) {
  extraction = extraction ?? createExtractor().extract();

  const fileReplacements = extraction.replacements.get(this.resourcePath);

  return fileReplacements
    ? applyReplacements(source, fileReplacements)
    : source;
};
