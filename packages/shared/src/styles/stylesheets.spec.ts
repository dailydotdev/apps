import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

const getStylesheets = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);

    if (entry.isDirectory()) {
      return getStylesheets(path);
    }

    return entry.name.endsWith('.css') ? [path] : [];
  });

describe('stylesheets', () => {
  it.each(getStylesheets(__dirname).map((path) => relative(__dirname, path)))(
    'does not append a hex alpha suffix to theme() in %s',
    (path) => {
      const css = readFileSync(join(__dirname, path), 'utf8');

      expect(css.match(/theme\([^)]*\)\s*[0-9a-f]{2}(?=[\s;),])/gi)).toBeNull();
    },
  );
});
