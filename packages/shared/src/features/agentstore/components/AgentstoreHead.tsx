import type { ReactElement } from 'react';
import React from 'react';
import Head from 'next/head';
import { agentstoreBg } from '../../../styles/custom';
import { fontUrl } from '../chatApps';
import { getFirstPaintScript } from '../firstPaint';

/** In the page and not in a stylesheet, which would look for it on the CDN. */
const css = `@font-face {
  font-family: 'Plus Jakarta Sans';
  src: url('${fontUrl}') format('woff2');
  font-weight: 200 800;
  font-display: block;
}
html[data-forced-theme] {
  background: ${agentstoreBg};
}`;

/**
 * What a page of the store needs before its first paint. A gated page only
 * gets it on a device where the gate was open before.
 */
export const AgentstoreHead = ({
  isGated = false,
}: {
  isGated?: boolean;
}): ReactElement => (
  <Head>
    <style key="agentstore-css" dangerouslySetInnerHTML={{ __html: css }} />
    <script
      key="agentstore-first-paint"
      dangerouslySetInnerHTML={{ __html: getFirstPaintScript(isGated) }}
    />
  </Head>
);
