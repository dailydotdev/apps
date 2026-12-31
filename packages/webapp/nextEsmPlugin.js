/* eslint-disable @typescript-eslint/no-var-requires */
const { existsSync } = require('fs');
const { dirname } = require('path');

const COMMON_JS =
  /([\\/]node_modules[\\/]next[\\/]dist)([\\/](?:client|lib|pages|shared)[\\/])/;
// Next publishes this one without an ESM copy.
const POLYFILLS = /^\.\.\/build\/polyfills\/polyfill-module$/;

const toEsm = (path) => path.replace(COMMON_JS, '$1/esm$2');

/**
 * Swaps Next's own browser files for the ESM copies it ships next to them, so
 * webpack can drop the exports nobody imports. Every import is swapped the
 * same way, which keeps Next's contexts and singletons one of a kind.
 *
 * The app router is left alone: its server manifest looks its client files up
 * by their CommonJS paths.
 */
class NextEsmPlugin {
  // eslint-disable-next-line class-methods-use-this
  apply(compiler) {
    compiler.hooks.normalModuleFactory.tap('NextEsmPlugin', (factory) => {
      factory.hooks.beforeResolve.tap('NextEsmPlugin', (data) => {
        if (POLYFILLS.test(data.request)) {
          // eslint-disable-next-line no-param-reassign
          data.request = 'next/dist/build/polyfills/polyfill-module';
        }
      });
      factory.hooks.afterResolve.tap('NextEsmPlugin', (data) => {
        const { createData, contextInfo } = data;
        const { resource } = createData;

        if (
          !resource ||
          !COMMON_JS.test(resource) ||
          contextInfo.issuerLayer?.startsWith('app-') ||
          createData.layer?.startsWith('app-')
        ) {
          return;
        }

        const esm = toEsm(resource);

        if (!existsSync(esm)) {
          return;
        }

        createData.request = toEsm(createData.request);
        createData.userRequest = toEsm(createData.userRequest);
        createData.resource = esm;
        createData.context = dirname(esm);
        createData.resourceResolveData = {
          ...createData.resourceResolveData,
          path: esm,
        };
      });
    });
  }
}

module.exports = NextEsmPlugin;
