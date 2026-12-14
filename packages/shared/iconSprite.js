/* eslint-disable @typescript-eslint/no-var-requires */
// Builds the external SVG sprite that icons render from, so their markup is
// fetched and cached as one file instead of shipping inside the JS bundles.
//
// Each icon file is optimized exactly like @svgr/webpack does (same svgo
// config, same `#fff` to `currentcolor` replacement), so a sprite icon draws
// the same shapes the inline component did. Files with ids (gradients, masks,
// clip paths), styles or animations are left out and stay inline components.
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const svgo = require('@svgr/plugin-svgo').default;

const iconsDir = path.join(__dirname, 'src', 'components', 'icons');
const currentColorValue = /="(#fff|#FFF|#FFFFFF)"/g;
const notSpriteSafe =
  /\bid=|url\(|<style|\bclass=|<(animate|set|image|foreignObject)\b/;
const skippedRootAttributes = new Set([
  'xmlns',
  'xmlns:xlink',
  'width',
  'height',
]);

const toReactProp = (name) =>
  name.replace(/[-:]([a-z])/g, (_, char) => char.toUpperCase());

const listSvgFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const filePath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      return listSvgFiles(filePath);
    }

    return entry.name.endsWith('.svg') ? [filePath] : [];
  });

const optimizeIcon = (source, filePath) => {
  const optimized = svgo(
    source,
    { svgo: true, icon: true, runtimeConfig: true },
    { filePath },
  ).replace(currentColorValue, '="currentcolor"');

  if (notSpriteSafe.test(optimized)) {
    return null;
  }

  const [, rootAttributes, children] = optimized.match(
    /^<svg([^>]*)>([\s\S]*)<\/svg>$/,
  );
  const svgProps = {};
  let viewBox;

  rootAttributes.replace(/([\w:-]+)="([^"]*)"/g, (_, name, value) => {
    if (name === 'viewBox') {
      viewBox = value;
    }

    if (!skippedRootAttributes.has(name)) {
      svgProps[toReactProp(name)] = value;
    }
  });

  if (!viewBox) {
    return null;
  }

  const id = `icon-${path
    .relative(iconsDir, filePath)
    .replace(/\.svg$/, '')
    .split(path.sep)
    .join('-')}`;

  return { id, svgProps, viewBox, children };
};

let cachedSprite;

const buildIconSprite = () => {
  if (cachedSprite) {
    return cachedSprite;
  }

  const icons = new Map();
  const symbols = listSvgFiles(iconsDir)
    .sort()
    .map((filePath) => {
      const source = fs.readFileSync(filePath, 'utf8');
      const icon = optimizeIcon(source, filePath);

      if (!icon) {
        return '';
      }

      icons.set(filePath, { ...icon, source });

      // A symbol instance clips to its viewBox; the inline svg it replaces did
      // not when its box was a different shape than the viewBox.
      return `<symbol id="${icon.id}" viewBox="${icon.viewBox}" overflow="visible">${icon.children}</symbol>`;
    });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join('')}</svg>`;
  const version = createHash('sha256').update(svg).digest('hex').slice(0, 12);

  cachedSprite = { svg, version, icons };

  return cachedSprite;
};

const writeIconSprite = (outputPath) => {
  const sprite = buildIconSprite();
  const current = fs.existsSync(outputPath)
    ? fs.readFileSync(outputPath, 'utf8')
    : null;

  if (current !== sprite.svg) {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, sprite.svg);
  }

  return sprite;
};

// The icon a file renders from the sprite, or null when it must stay inline:
// not sprite safe, or edited since the sprite was built (dev server).
const getSpriteIcon = (filePath, source) => {
  const icon = buildIconSprite().icons.get(filePath);

  return icon && icon.source === source ? icon : null;
};

module.exports = { buildIconSprite, writeIconSprite, getSpriteIcon };
