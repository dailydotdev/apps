import type { MouseEvent } from 'react';
import { useState } from 'react';
import { isAppleDevice, isIOS } from '../../../lib/func';

const websiteChat = 'https://claude.ai/new';
const appChat = 'claude://claude.ai/new';
const appWaitMs = 500;

const isComputer = (): boolean => {
  const { userAgent, maxTouchPoints } = window.navigator;
  const isIPad = isAppleDevice() && maxTouchPoints > 1;

  return !isIOS() && !isIPad && !/Android/i.test(userAgent);
};

/** A hidden frame keeps this page in place in browsers that don't know the app. */
const openApp = (url: string): void => {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.src = url;
  document.body.append(frame);
};

/**
 * Opens a new chat in the Claude app on a computer. The page loses focus when the
 * browser asks about the app or the app opens. If it doesn't, the app isn't
 * there, and the website opens. On phones the website's address opens the app.
 */
export const useClaudeApp = (): {
  openInApp: (event: MouseEvent<HTMLAnchorElement>) => void;
  /** Where the last press goes on the website, for people who need it. */
  websiteUrl?: string;
} => {
  const [websiteUrl, setWebsiteUrl] = useState<string>();

  const openInApp = (event: MouseEvent<HTMLAnchorElement>) => {
    const { href } = event.currentTarget;
    const isNewTab = event.metaKey || event.ctrlKey || event.shiftKey;

    if (isNewTab || !href.startsWith(websiteChat) || !isComputer()) {
      return;
    }

    event.preventDefault();
    setWebsiteUrl(href);

    const timer = setTimeout(() => window.location.assign(href), appWaitMs);
    window.addEventListener('blur', () => clearTimeout(timer), { once: true });
    openApp(href.replace(websiteChat, appChat));
  };

  return { openInApp, websiteUrl };
};
