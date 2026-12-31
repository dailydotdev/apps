import { withSerwist } from '@serwist/turbopack';
// eslint-disable-next-line import/no-extraneous-dependencies
import withBundleAnalyzerInit from '@next/bundle-analyzer';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { writeIconSprite } from '@dailydotdev/shared/iconSprite';
import type { NextConfig } from 'next';
import type { Redirect, Rewrite } from 'next/dist/lib/load-custom-routes';
import { getMarkdownRewrites } from './lib/markdownRoutes';
import NextEsmPlugin from './nextEsmPlugin';

const { version } = JSON.parse(
  readFileSync('../extension/package.json', 'utf8'),
);

const withBundleAnalyzer = withBundleAnalyzerInit({
  enabled: process.env.ANALYZE === 'true',
});

// Served from the app origin, not the CDN asset prefix: `<use href>` only
// loads same-origin sprites. Generated on every build, so it isn't committed.
const iconSpritePath = '/app/assets/icons.svg';
const iconSprite = writeIconSprite(`./public${iconSpritePath}`);
const iconSpriteUrl = `${iconSpritePath}?v=${iconSprite.version}`;

// Builds that registered their GraphQL documents with the API (the `build`
// script, given the secret) ship them as hashes instead of text. The text goes
// to a file the client only fetches if the API does not know a hash (see
// `shared/src/graphql/persistedQueries.ts`).
const persistedDocumentsPath = '/app/assets/persisted-documents.json';
const shipsPersistedDocuments =
  process.env.NODE_ENV === 'production' &&
  !!process.env.PERSISTED_QUERIES_SECRET;
const persistedDocumentsUrl = shipsPersistedDocuments
  ? `${persistedDocumentsPath}?v=${
      // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
      require('@dailydotdev/shared/scripts/persistedDocuments').writeReferenceTexts(
        `./public${persistedDocumentsPath}`,
      ).version
    }`
  : undefined;

const iconLoader = {
  loader: require.resolve('@dailydotdev/shared/iconSpriteLoader'),
  options: {
    icon: true,
    svgo: true,
    replaceAttrValues: {
      '#fff': 'currentcolor',
      '#FFF': 'currentcolor',
      '#FFFFFF': 'currentcolor',
    },
    svgProps: {
      className: 'icon',
    },
  },
};

// Pages rendered through `getMainFeedLayout`. They import the feed layout
// statically, and `/` is already at Next's `maxInitialRequests`, so without
// the cache group below every one of them inlines its own copy of it.
const feedPageChunks = new Set(
  [
    'index',
    'popular',
    'my-feed',
    'following',
    'upvoted',
    'posts',
    'posts/latest',
    'posts/discussed',
    'posts/upvoted',
    'feeds/new',
    'feeds/[slugOrId]',
    'feeds/[slugOrId]/edit',
    'search/posts',
  ].map((page) => `pages/${page}`),
);

type NextSvgFileLoaderRule = {
  test?: { test?: (value: string) => boolean };
  issuer?: unknown;
  resourceQuery?: { not?: RegExp[] };
  exclude?: RegExp;
};

const securityHeaders = [
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
];

const noindexHeaders = [
  {
    key: 'X-Robots-Tag',
    value: 'noindex, nofollow',
  },
];

// The daily.dev router (a Cloudflare Worker) proves its requests with this
// secret. Anything else reached the Vercel host directly, skipping the
// router's agent gateway and noindex rules, so it goes to the same path on
// daily.dev. Only the production build has the secret.
const appOriginAuth = process.env.APP_ORIGIN_AUTH;

// Header conditions match as regexes; a value that stops matching the
// router's header would loop every request.
if (appOriginAuth && !/^[\w-]+$/.test(appOriginAuth)) {
  throw new Error('APP_ORIGIN_AUTH may only contain letters, digits, _ and -');
}

const appOriginRedirects: Redirect[] = appOriginAuth
  ? [
      {
        source: '/:path*',
        missing: [
          { type: 'header', key: 'x-app-origin-auth', value: appOriginAuth },
        ],
        destination: 'https://daily.dev/:path*',
        permanent: true,
      },
    ]
  : [];

const nextConfig: NextConfig = {
  transpilePackages: ['@dailydotdev/shared'],
  allowedDevOrigins: ['app.local.fylla.dev', 'app.staging.daily.dev'],
  // CI runs the webapp typecheck (`typecheck_webapp`), so Vercel skips it.
  typescript: { ignoreBuildErrors: process.env.VERCEL === '1' },
  turbopack: {
    rules: {
      '*.svg': {
        loaders: [iconLoader],
        as: '*.js',
      },
    },
  },
  experimental: {
    // The client router filter is a bloom filter of App Router paths that
    // forces a full page load on a match. Our only App Router route is the
    // service worker handler, so the filter holds one entry, is 20 bits wide,
    // and matches ~0.2% of page paths by accident (e.g. some /messages/<id>),
    // reloading the whole app on those links. Nothing links to the handler.
    clientRouterFilter: false,
    // Next's default merges the CSS modules of a page's chunks into shared
    // files, so the same rules ship in several of a page's stylesheets. With
    // merging off, each chunk keeps its own CSS and pages load less of it.
    // Turbopack, which `next dev` runs on, refuses to start with it set.
    ...(!process.env.TURBOPACK && { cssChunking: false }),
    turbopackFileSystemCacheForDev: false,
    useTypeScriptCli: false, // to not clash with our strict ts setup
  },
  ...withBundleAnalyzer({
    compiler: {
      reactRemoveProperties: { properties: ['^data-testid$'] },
      // `_document` inlines the symbols of the icons a page server renders.
      defineServer: {
        'process.env.ICON_SPRITE': iconSprite.svg,
      },
    },
    webpack: (config, { isServer, dev }) => {
      // Grab the existing rule that handles SVG imports
      const fileLoaderRule = config.module.rules.find(
        (rule: NextSvgFileLoaderRule) => rule.test?.test?.('.svg'),
      );

      if (!fileLoaderRule?.issuer || !fileLoaderRule.resourceQuery?.not) {
        throw new Error('Expected Next.js SVG file loader rule to exist');
      }

      config.module.rules.push(
        // Convert all other *.svg imports to React components
        {
          test: /\.svg$/i,
          issuer: fileLoaderRule.issuer,
          resourceQuery: {
            not: [...fileLoaderRule.resourceQuery.not, /url/],
          }, // exclude if *.svg?url
          use: [iconLoader],
        },
      );

      // Modify the file loader rule to ignore *.svg, since we have it handled now.
      fileLoaderRule.exclude = /\.svg$/i;
      // Pre loaders run from the last rule to the first, so this one reads what
      // the two below leave.
      if (!isServer && !dev) {
        config.module.rules.push({
          test: /\.ts$/,
          include: resolve('../shared/src'),
          enforce: 'pre',
          use: [{ loader: resolve('./splitExportsLoader.js') }],
        });
      }
      config.module.rules.push({
        test: /\.tsx?$/,
        exclude: /node_modules/,
        enforce: 'pre',
        use: [{ loader: resolve('./inlineEnumsLoader.js') }],
      });
      config.module.rules.push({
        test: /\.m?js/,
        resolve: {
          fullySpecified: false,
        },
      });

      if (!isServer && !dev && shipsPersistedDocuments) {
        config.module.rules.push({
          test: /\.tsx?$/,
          enforce: 'pre',
          exclude: /node_modules/,
          use: [
            require.resolve('@dailydotdev/shared/scripts/persistedDocumentsLoader'),
          ],
        });
      }

      // we don't need cross-fetch in our bundle since we are using the native fetch
      // cross-fetch is here due to graphql-request dependency
      // it was removedi n graphql-request@7.x but due to a lot of breaking changes
      // for now we apply https://github.com/graffle-js/graffle/pull/296
      // as patch graphql-request manually through pnpm
      // eslint-disable-next-line no-param-reassign
      config.resolve.alias['cross-fetch'] = false;

      if (!isServer) {
        // eslint-disable-next-line no-param-reassign
        config.resolve.alias['graphql-request$'] =
          require.resolve('./lib/graphqlRequest.ts');
        // GrowthBook's visual editor experiments, which boot never sends.
        // eslint-disable-next-line no-param-reassign
        config.resolve.alias['dom-mutator'] = false;
        // GrowthBook's own fetching and streaming of features. Ours come with
        // boot, and nothing in the browser gives GrowthBook a client key.
        // eslint-disable-next-line no-param-reassign
        config.resolve.alias['./feature-repository.mjs'] = false;
      }

      // Below Next's own groups and webpack's defaults, so it only takes what
      // they leave inlined in the feed pages, and only what every feed page
      // shares, so one page's extras never ride along on the others.
      // `enforce` skips `maxInitialRequests`, which is what stops the default
      // group from splitting them.
      if (!isServer && config.optimization.splitChunks) {
        // eslint-disable-next-line no-param-reassign
        config.optimization.splitChunks.cacheGroups.feedPages = {
          name: 'feedPages',
          chunks: (chunk: { name?: string }) =>
            feedPageChunks.has(chunk.name ?? ''),
          test: (module: { type?: string }) => !module.type?.startsWith('css'),
          minChunks: feedPageChunks.size,
          priority: -30,
          enforce: true,
          reuseExistingChunk: true,
        };
      }

      if (!isServer && !dev) {
        config.plugins.push(new NextEsmPlugin());
        // Chunk names and hashes are listed in the runtime and the build
        // manifest, which every page loads.
        // eslint-disable-next-line no-param-reassign
        config.output.hashDigestLength = 6;
        // eslint-disable-next-line no-param-reassign
        config.output.chunkFilename = 'static/chunks/[id].[contenthash].js';
        // eslint-disable-next-line no-param-reassign
        config.optimization.chunkIds = 'total-size';
        // eslint-disable-next-line no-param-reassign
        config.optimization.moduleIds = 'size';
      }

      if (!isServer && !dev && config.optimization.splitChunks) {
        // eslint-disable-next-line no-param-reassign
        config.optimization.splitChunks.maxInitialRequests = 32;
      }

      // The chat client only connects from the browser, and Strophe's node
      // build imports optional peers (@xmldom/xmldom) we don't install.
      if (isServer) {
        // eslint-disable-next-line no-param-reassign
        config.resolve.alias['strophe.js'] = false;
      }

      return config;
    },
    env: {
      CURRENT_VERSION: version,
      ICON_SPRITE_URL: iconSpriteUrl,
      ...(persistedDocumentsUrl && {
        PERSISTED_DOCUMENTS_URL: persistedDocumentsUrl,
      }),
      // If both CHROME and EDGE IDs are present (e.g. in a shared CI environment),
      // Chrome silently takes precedence. Since the ID is baked into the build and
      // getBrowserExtensionInstallId cannot distinguish the user's browser, this is expected.
      NEXT_PUBLIC_DAILY_EXTENSION_ID:
        process.env.NEXT_PUBLIC_DAILY_EXTENSION_ID ||
        process.env.EXTENSION_ID_CHROME ||
        process.env.EXTENSION_ID_EDGE ||
        '',
    },
    assetPrefix: process.env.NEXT_PUBLIC_CDN_ASSET_PREFIX,
    rewrites: async () => {
      const rewrites: Rewrite[] = [
        {
          source: '/api/sitemaps/:path*',
          destination: `${process.env.NEXT_PUBLIC_API_URL}/sitemaps/:path*`,
        },
        {
          source: '/search',
          destination: '/search/posts',
        },
        {
          // The squad page's About segment has an address; it is the same
          // page with that segment open.
          source: '/squads/:handle/about',
          destination: '/squads/:handle?tab=about',
        },
        {
          source: '/squads/:handle/jobs',
          destination: '/squads/:handle?tab=jobs',
        },
        {
          source: '/posts/:id',
          destination: '/posts/:id/share',
          has: [
            {
              type: 'query',
              key: 'userid',
            },
          ],
        },
      ];

      // to support GitPod environment and avoid CORS issues, we need to proxy the API requests
      if (process.env.NEXT_PUBLIC_DOMAIN === 'localhost') {
        rewrites.unshift({
          source: '/api/:path*',
          destination: `${process.env.NEXT_PUBLIC_API_URL}/:path*`,
        });
      }

      return {
        beforeFiles: [
          {
            source: '/agentstore.md',
            destination: `${process.env.NEXT_PUBLIC_API_URL}/agentstore.md`,
          },
          {
            source: '/.well-known/security.txt',
            destination: '/api/files/security',
          },
          {
            source: '/plus',
            destination: '/plus/gift',
            has: [
              {
                type: 'query',
                key: 'gift',
              },
            ],
          },
          // Markdown versions of pages for AI agents (llms.txt spec)
          // These enable direct URL access (e.g., /sources.md).
          ...getMarkdownRewrites(),
        ],
        // regular rewrites
        afterFiles: rewrites,
        fallback: [],
      };
    },
    redirects: async () => {
      const oldPublicAssets = [
        'dailydev.svg',
        'google.svg',
        'maskable_icon.png',
        'mstile-150x150.png',
      ];

      return [
        ...appOriginRedirects,
        // The webapp's old /assets files moved to public/app/assets (served at
        // /app/assets, which the daily.dev router proxies to the app origin). New webapp
        // assets go in public/app/assets/; this wildcard redirect keeps old /assets URLs
        // working for backward compatibility.
        {
          source: '/assets/:path*',
          destination: '/app/assets/:path*',
          permanent: true,
        },
        {
          source: '/daily',
          destination: '/',
          permanent: false,
        },
        // The paid web funnel is gone; old ad and campaign links land on
        // signup. Next carries the query string over.
        {
          source: '/helloworld/:path*',
          destination: '/onboarding',
          permanent: false,
        },
        {
          source: '/agent/:path*',
          destination: '/',
          permanent: false,
        },
        {
          source: '/explore/:tag',
          destination: '/',
          permanent: false,
        },
        {
          source: '/mobile',
          destination: '/',
          permanent: true,
        },
        {
          source: '/brand',
          destination: '/',
          permanent: true,
        },
        {
          source: '/about',
          destination: '/',
          permanent: true,
        },
        {
          source: '/premium',
          destination: '/plus',
          permanent: true,
        },
        {
          source: '/monthly-prize',
          destination: '/',
          permanent: true,
        },
        {
          source: '/submit-a-guest-post',
          destination: '/',
          permanent: true,
        },
        {
          source: '/giveaway',
          destination: '/',
          permanent: true,
        },
        {
          source: '/discussed',
          destination: '/posts/discussed',
          permanent: true,
        },
        // The /watercooler feed page was removed; the squad lives on.
        {
          source: '/watercooler',
          destination: '/squads/watercooler',
          permanent: false,
        },
        // The worlds feature was removed: the index was a reader leaderboard,
        // and a world belonged to a profile.
        {
          source: '/world',
          destination: '/users',
          permanent: true,
        },
        {
          source: '/world/:userId',
          destination: '/:userId',
          permanent: true,
        },
        // Creator links printed in YouTube descriptions (e.g.
        // daily.dev/w/the-coding-sloth). No route in this app serves them, so every
        // visitor landed on a 404. Send them to signup, keeping the creator
        // slug for attribution.
        {
          source: '/w/:creator',
          destination:
            '/onboarding?utm_source=youtube&utm_medium=creator&utm_campaign=:creator',
          permanent: false,
        },
        {
          source: '/topic/:path*',
          destination: '/tags/:path*',
          permanent: true,
        },
        {
          source: '/posts/release-notes-updates-live-jp5x9el1t',
          destination: '/posts/release-notes-updates-live--jp5x9el1t',
          permanent: true,
        },
        ...oldPublicAssets.map((asset) => ({
          source: `/${asset}`,
          destination: `${
            process.env.NEXT_PUBLIC_CDN_ASSET_PREFIX || ''
          }/app/assets/${asset}`,
          permanent: true,
        })),
        {
          source: '/posts/finder',
          destination: '/search?provider=posts',
          permanent: false,
        },
        {
          source: '/signup',
          destination: '/onboarding',
          permanent: false,
        },
        // so we can't access /share route directly
        {
          source: '/posts/:id/share',
          destination: '/posts/:id',
          permanent: false,
        },
        {
          source: '/posts/:id/read',
          destination: '/articles/:id',
          permanent: false,
        },
        // the layout v2 mirror is reachable through the proxy rewrite only
        {
          source: '/layout-v2/:path*',
          destination: '/:path*',
          permanent: false,
        },
        // so we can't access /plus/gift route directly
        {
          source: '/plus/gift',
          destination: '/plus',
          permanent: false,
        },
        // the recruiter self-serve section is closed; this catches /recruiter
        // and every route under it so the flow can't be started or resumed
        {
          source: '/recruiter/:path*',
          destination: '/',
          permanent: false,
        },
        // well-known redirect for change password
        {
          source: '/.well-known/change-password',
          destination: '/settings/security',
          permanent: false,
        },
        {
          source: '/devcard',
          destination: '/settings/customization/devcard',
          permanent: true,
        },
        {
          source: '/account/notifications',
          destination: '/settings/customization/streaks',
          permanent: true,
          has: [
            {
              type: 'query',
              key: 's',
              value: 'timezone',
            },
          ],
        },
        // Content preferences and Blocked content are one Filters page now
        {
          source: '/settings/feed/:page(preferences|blocked)',
          destination: '/settings/feed/filters',
          permanent: false,
        },
        {
          source: '/account/integrations',
          destination: '/settings/customization/integrations',
          permanent: true,
        },
        {
          source: '/account/:path*',
          destination: '/settings/:path*',
          permanent: true,
        },
        {
          source: '/sources/briefing',
          destination: '/briefing',
          permanent: false,
        },
        {
          source: '/opportunity/:path*',
          destination: '/jobs/:path*',
          permanent: true,
        },
        {
          source: '/welcome',
          destination: '/onboarding',
          permanent: true,
        },
        {
          source: '/jobs/welcome',
          destination: '/jobs',
          permanent: true,
        },
        {
          source: '/em/t/c',
          destination: `${process.env.NEXT_PUBLIC_API_URL}/em/t/c`,
          permanent: false,
        },
      ];
    },
    headers: async () => {
      // NEXT_PUBLIC_DAILY_EXTENSION_ID is the build-time fallback in case the
      // runtime env misses the raw ids.
      const extensionIds = [
        process.env.EXTENSION_ID_CHROME ||
          process.env.NEXT_PUBLIC_DAILY_EXTENSION_ID,
        process.env.EXTENSION_ID_EDGE,
        process.env.EXTENSION_ID_OPERA,
      ].filter(Boolean);
      const embedFrameAncestors = [
        "'self'",
        ...extensionIds.map((id) => `chrome-extension://${id}`),
      ].join(' ');

      return [
        {
          // Versioned by the `v` query, which changes with the sprite. The
          // ChatGPT widget fetches it from OpenAI's origin.
          source: iconSpritePath,
          headers: [
            {
              key: 'Cache-Control',
              value: 'public, max-age=31536000, immutable',
            },
            { key: 'Access-Control-Allow-Origin', value: '*' },
          ],
        },
        {
          source: '/:path*',
          headers: [
            ...securityHeaders,
            {
              key: 'X-Recruiting',
              value:
                'We are hiring! Check https://daily.dev/careers for more info!',
            },
            // AI agent discovery headers (llms.txt spec)
            { key: 'Link', value: '</llms.txt>; rel="llms-txt"' },
            { key: 'X-Llms-Txt', value: '/llms.txt' },
          ],
        },
        {
          source: '/.well-known/apple-app-site-association',
          headers: [
            { key: 'Content-Type', value: 'application/json' },
            { key: 'Cache-Control', value: 'no-cache' },
          ],
        },
        {
          source: '/articles/:path*',
          headers: noindexHeaders,
        },
        {
          source: '/posts/:id/read',
          headers: noindexHeaders,
        },
        {
          // Screenshot targets for the share images; they mirror post and
          // profile content without any of the pages' own indexing gates.
          source: '/image-generator/:path*',
          headers: noindexHeaders,
        },
        {
          source: '/embed/chatgpt/:path*',
          headers: noindexHeaders,
        },
        {
          // Static page (headers can't come from the page itself); framing is
          // limited to our own origin and our extensions. This CSP takes
          // precedence over the global X-Frame-Options in modern browsers.
          source: '/embed/mf',
          headers: [
            {
              key: 'Content-Security-Policy',
              value: `frame-ancestors ${embedFrameAncestors}`,
            },
          ],
        },
      ];
    },
    poweredByHeader: false,
    reactStrictMode: false,
    productionBrowserSourceMaps: process.env.SOURCE_MAPS === 'true',
  }),
};

export default withSerwist(nextConfig);
