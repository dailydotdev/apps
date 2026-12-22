/* eslint-disable @typescript-eslint/no-var-requires */
// Webpack/rspack/turbopack loader for `*.svg` imports. Icons in the sprite
// (see iconSprite.js) become a small component that renders
// `<svg><use href="sprite#id" /></svg>`; every other SVG goes through
// @svgr/webpack as before. Options are @svgr/webpack's.
// The sprite's URL comes from `process.env.ICON_SPRITE_URL` in SpriteIcon.tsx,
// never from here: webpack's persistent cache does not key modules on loader
// options, so a cached icon would keep the URL of an older sprite.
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
  const icon = getSpriteIcon(this.resourcePath, source.toString());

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
export default createSpriteIcon(${JSON.stringify(icon.id)}, ${JSON.stringify(
    icon.svgProps,
  )});
`;
};
