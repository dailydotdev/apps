// The JS and CSS each webapp route loads before it renders, read from a live
// deployment's Next.js build manifest. Every route is covered without a
// browser; what a page lazily loads or prefetches comes from the page-weight
// spec.
//
//   node weight/manifest.mjs <baseline url> <head url> <out.json>
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { runInNewContext } from 'node:vm';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

// Loaded by every route: the Next.js runtime and the _app bundle.
const SHARED_FILE = /\/chunks\/(polyfills|webpack|framework|main|pages\/_app)-/;

const request = async (url) => {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, 'accept-encoding': 'br, gzip' },
    redirect: 'follow',
  });
  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  return response;
};

const decode = (buffer, encoding) => {
  if (encoding === 'br') {
    return brotliDecompressSync(buffer);
  }
  if (encoding === 'gzip') {
    return gunzipSync(buffer);
  }
  return buffer;
};

// Node's fetch decodes bodies on the fly and drops the original length, so
// the wire size is read from a raw socket-level request instead.
const measureFile = async (url) => {
  const { request: httpsRequest } = await import('node:https');
  return new Promise((resolve, reject) => {
    const req = httpsRequest(
      url,
      {
        headers: { 'user-agent': USER_AGENT, 'accept-encoding': 'br, gzip' },
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`${url} answered ${res.statusCode}`));
          return;
        }
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const raw = Buffer.concat(chunks);
          resolve({
            wire: raw.length,
            raw: decode(raw, res.headers['content-encoding']).length,
          });
        });
      },
    );
    req.on('error', reject);
    req.end();
  });
};

const inBatches = async (items, size, fn) => {
  const results = [];
  for (let i = 0; i < items.length; i += size) {
    results.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  }
  return results;
};

export const readDeployment = async (baseUrl) => {
  const response = await request(`${baseUrl}/posts`);
  const origin = new URL(response.url).origin;
  const html = await response.text();
  const scripts = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(
    ([, src]) => src,
  );
  const manifestPath = scripts.find((src) => src.includes('_buildManifest'));
  if (!manifestPath) {
    throw new Error(`No build manifest on ${response.url}`);
  }
  const query = new URL(manifestPath, origin).search;
  const context = { self: {} };
  runInNewContext(
    await (await request(new URL(manifestPath, origin))).text(),
    context,
  );
  const manifest = context.self.__BUILD_MANIFEST;
  const toFile = (src) =>
    new URL(src, origin).pathname.replace(/^\/_next\//, '');
  // The global stylesheets are linked by _app, so /posts links them along
  // with its own.
  const postsFiles = new Set(manifest['/posts']);
  const stylesheets = [
    ...new Set(
      [...html.matchAll(/<link[^>]*\shref="([^"]+\.css[^"]*)"/g)].map(
        ([, href]) => toFile(href),
      ),
    ),
  ].filter((file) => !postsFiles.has(file));
  const shared = [
    ...scripts.filter((src) => SHARED_FILE.test(src)).map(toFile),
    ...stylesheets,
  ];
  const routes = Object.fromEntries(
    Object.entries(manifest)
      .filter(([route]) => route.startsWith('/') && route !== '/_error')
      .map(([route, files]) => [
        route,
        [...new Set([...shared, ...files])].filter((file) =>
          /\.(js|css)$/.test(file),
        ),
      ]),
  );
  const files = [...new Set(Object.values(routes).flat())];
  const sizes = Object.fromEntries(
    await inBatches(files, 16, async (file) => [
      file,
      await measureFile(`${origin}/_next/${file}${query}`),
    ]),
  );

  return { origin, routes, sizes };
};

const total = (files, sizes, extension) =>
  files
    .filter((file) => file.endsWith(extension))
    .reduce(
      (sum, file) => ({
        wire: sum.wire + sizes[file].wire,
        raw: sum.raw + sizes[file].raw,
      }),
      { wire: 0, raw: 0 },
    );

export const routeTotals = ({ routes, sizes }) =>
  Object.fromEntries(
    Object.entries(routes).map(([route, files]) => [
      route,
      { js: total(files, sizes, '.js'), css: total(files, sizes, '.css') },
    ]),
  );

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [baselineUrl, headUrl, out] = process.argv.slice(2);
  const [baseline, head] = await Promise.all(
    [baselineUrl, headUrl].map(async (url) =>
      routeTotals(await readDeployment(url)),
    ),
  );
  writeFileSync(
    out,
    JSON.stringify({
      baseline,
      head,
      gated: process.env.WEIGHT_GATED === 'true',
      note: process.env.WEIGHT_NOTE || undefined,
    }),
  );
}
