/* eslint-disable @typescript-eslint/no-var-requires */
// Webpack/rspack/turbopack loader for `*.svg` imports. Icons in the sprite
// (see iconSprite.js) become a small component that renders
// `<svg><use href="sprite#id" /></svg>`; every other SVG goes through
// @svgr/webpack as before. Options are @svgr/webpack's plus `spriteUrl`.
const path = require('path');
const svgrLoader = require('@svgr/webpack').default;
const { getSpriteIcon } = require('./iconSprite');

const spriteIconModule = path.join(
  __dirname,
  'src',
  'components',
  'SpriteIcon.tsx',
);

module.exports = function iconSpriteLoader(source) {
  const { spriteUrl } = this.getOptions();
  const icon = spriteUrl && getSpriteIcon(this.resourcePath, source.toString());

  if (!icon) {
    return svgrLoader.call(this, source);
  }

  const importPath = path
    .relative(path.dirname(this.resourcePath), spriteIconModule)
    .split(path.sep)
    .join('/');

  return `import { createSpriteIcon } from ${JSON.stringify(
    importPath.startsWith('.') ? importPath : `./${importPath}`,
  )};
export default createSpriteIcon(${JSON.stringify(
    `${spriteUrl}#${icon.id}`,
  )}, ${JSON.stringify(icon.svgProps)});
`;
};
