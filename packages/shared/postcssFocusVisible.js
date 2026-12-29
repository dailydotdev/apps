/* eslint-disable @typescript-eslint/no-var-requires */

// Global `:focus-visible` rules used to come with polyfill copies scoped
// under `.js-focus-visible`, one class more specific, and rules elsewhere
// were written against that. Scoping the native rules under `:root` keeps
// them as specific, and `:host` does the same inside the companion's shadow
// root, where `:root` never matches. CSS modules never had the copies, so
// they're skipped.
const isModule = (result) =>
  /\.module\.css$/.test(
    result.opts.from || result.root.source?.input.file || '',
  );

module.exports = () => ({
  postcssPlugin: 'postcss-focus-visible-specificity',
  prepare(result) {
    if (isModule(result)) {
      return {};
    }
    return {
      Rule(rule) {
        if (!rule.selector.includes(':focus-visible')) {
          return;
        }
        // eslint-disable-next-line no-param-reassign
        rule.selectors = rule.selectors.flatMap((selector) =>
          selector.includes(':focus-visible') &&
          !/^:(root|host) /.test(selector)
            ? [`:root ${selector}`, `:host ${selector}`]
            : [selector],
        );
      },
    };
  },
});

module.exports.postcss = true;
