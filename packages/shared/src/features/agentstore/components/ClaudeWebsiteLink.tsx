import type { ReactElement } from 'react';
import React from 'react';

/** For people whose Claude app didn't open, once they pressed a button. */
export const ClaudeWebsiteLink = ({ url }: { url: string }): ReactElement => (
  <p className="text-text-tertiary typo-footnote">
    Claude didn&apos;t open?{' '}
    <a href={url} className="underline">
      Use the website
    </a>
  </p>
);
