/* eslint-disable import/no-extraneous-dependencies, @typescript-eslint/no-var-requires */
const focusVisible = require('postcss-focus-visible');

// The polyfill fallbacks target the global `focus-visible` and
// `js-focus-visible` classes, which CSS modules would hash into names the
// polyfill never sets, so module files skip them.
const isModule = (result) =>
  /\.module\.css$/.test(
    result.opts.from || result.root.source?.input.file || '',
  );

module.exports = (options) => {
  const plugin = focusVisible(options);
  return {
    postcssPlugin: 'postcss-focus-visible-globals',
    prepare(result) {
      return isModule(result) ? {} : plugin.prepare(result);
    },
  };
};

module.exports.postcss = true;
