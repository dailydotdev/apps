import type { ReactElement } from 'react';
import React from 'react';
import Head from 'next/head';
import { agentstoreBg } from '../../../styles/custom';
import { getRequestRedirectScript } from '../signup';

const css = `html[data-agentstore-request] {
  background: ${agentstoreBg};
}
html[data-agentstore-request] body {
  visibility: hidden;
}`;

/** For daily.dev's sign-in pages, which Agentstore's requests go through. */
export const AgentstoreRequestHead = ({
  path,
}: {
  path: string;
}): ReactElement => (
  <Head>
    <style
      key="agentstore-request-css"
      dangerouslySetInnerHTML={{ __html: css }}
    />
    <script
      key="agentstore-request"
      dangerouslySetInnerHTML={{ __html: getRequestRedirectScript(path) }}
    />
  </Head>
);
