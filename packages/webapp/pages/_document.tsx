import type { ReactElement } from 'react';
import React from 'react';
import type {
  DocumentContext,
  DocumentInitialProps,
  DocumentProps,
} from 'next/document';
import NextDocument, { Html, Head, Main, NextScript } from 'next/document';

const CHATGPT_EMBED_PAGES = ['/embed/chatgpt/post'];

type Props = DocumentProps & { isChatGptEmbed?: boolean };

const Document = ({ isChatGptEmbed }: Props): ReactElement => (
  <Html>
    <Head>
      {isChatGptEmbed && (
        // eslint-disable-next-line @next/next/no-sync-scripts
        <script src="/embed/chatgpt/bootstrap.js" />
      )}
    </Head>
    <body>
      <Main />
      <NextScript />
    </body>
  </Html>
);

Document.getInitialProps = async (
  ctx: DocumentContext,
): Promise<DocumentInitialProps & { isChatGptEmbed: boolean }> => ({
  ...(await NextDocument.getInitialProps(ctx)),
  isChatGptEmbed: CHATGPT_EMBED_PAGES.includes(ctx.pathname),
});

export default Document;
