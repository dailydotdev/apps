import type { ReactElement } from 'react';
import React from 'react';
import type {
  DocumentContext,
  DocumentInitialProps,
  DocumentProps,
} from 'next/document';
import NextDocument, { Html, Head, Main, NextScript } from 'next/document';
import { ServerIconsProvider } from '@dailydotdev/shared/src/components/SpriteIcon';
import {
  getCachedSessionScript,
  getEarlyBootScript,
} from '@dailydotdev/shared/src/lib/boot';
import { getEarlyFeedScript } from '@dailydotdev/shared/src/lib/earlyFeed';
import { isLocalhost } from '@dailydotdev/shared/src/lib/config';
import { isBareEmbedRoute } from '../lib/bareEmbedRoute';

const CHATGPT_EMBED_PAGES = ['/embed/chatgpt/post'];

const iconSymbols = new Map<string, string>(
  (process.env.ICON_SPRITE?.match(/<symbol[\s\S]*?<\/symbol>/g) ?? []).map(
    (symbol): [string, string] => [
      /id="([^"]+)"/.exec(symbol)?.[1] ?? '',
      symbol,
    ],
  ),
);
const spriteStarterId = iconSymbols.keys().next().value;

type Props = DocumentProps & {
  isChatGptEmbed?: boolean;
  shouldBootEarly?: boolean;
  shouldFetchFeedEarly?: boolean;
  serverIcons?: string;
};

const Document = ({
  isChatGptEmbed,
  shouldBootEarly,
  shouldFetchFeedEarly,
  serverIcons,
}: Props): ReactElement => (
  <Html lang="en">
    <Head>
      {isChatGptEmbed && (
        // eslint-disable-next-line @next/next/no-sync-scripts
        <script src="/embed/chatgpt/bootstrap.js" />
      )}
      {shouldBootEarly && (
        <script dangerouslySetInnerHTML={{ __html: getEarlyBootScript() }} />
      )}
      {shouldFetchFeedEarly && (
        <script dangerouslySetInnerHTML={{ __html: getEarlyFeedScript() }} />
      )}
      <script dangerouslySetInnerHTML={{ __html: getCachedSessionScript() }} />
    </Head>
    <body>
      {serverIcons && (
        <svg
          style={{ display: 'none' }}
          dangerouslySetInnerHTML={{ __html: serverIcons }}
        />
      )}
      {!isChatGptEmbed && (
        // Starts loading the sprite with the HTML, as the same request the
        // icons rendered on the client make (a preload would not be reused).
        // It references a real symbol: Firefox skips an empty fragment.
        <svg aria-hidden width="0" height="0" style={{ position: 'absolute' }}>
          <use href={`${process.env.ICON_SPRITE_URL}#${spriteStarterId}`} />
        </svg>
      )}
      <Main />
      <NextScript />
    </body>
  </Html>
);

Document.getInitialProps = async (
  ctx: DocumentContext,
): Promise<
  DocumentInitialProps &
    Required<
      Pick<
        Props,
        | 'isChatGptEmbed'
        | 'shouldBootEarly'
        | 'shouldFetchFeedEarly'
        | 'serverIcons'
      >
    >
> => {
  const icons = new Set<string>();
  const { renderPage } = ctx;
  // eslint-disable-next-line no-param-reassign
  ctx.renderPage = () =>
    renderPage({
      enhanceApp: (App) =>
        function AppWithServerIcons(props) {
          return (
            <ServerIconsProvider icons={icons}>
              <App {...props} />
            </ServerIconsProvider>
          );
        },
    });
  const initialProps = await NextDocument.getInitialProps(ctx);

  return {
    ...initialProps,
    isChatGptEmbed: CHATGPT_EMBED_PAGES.includes(ctx.pathname),
    // Localhost calls the API through a rewrite the server doesn't know of.
    shouldBootEarly: !isLocalhost && !isBareEmbedRoute(ctx.pathname),
    shouldFetchFeedEarly: !isLocalhost && ctx.pathname === '/',
    serverIcons: [...icons].map((id) => iconSymbols.get(id) ?? '').join(''),
  };
};

export default Document;
