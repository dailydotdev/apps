import type { MouseEvent } from 'react';
import { useState } from 'react';
import { isAppleDevice, isIOS } from '../../../lib/func';

const websiteOrigin = 'https://claude.ai/';
const appOrigin = 'claude://claude.ai/';
const appWaitMs = 2500;

const isComputer = (): boolean => {
  const { userAgent, maxTouchPoints } = window.navigator;
  const isIPad = isAppleDevice() && maxTouchPoints > 1;

  return !isIOS() && !isIPad && !/Android/i.test(userAgent);
};

const openWebsite = (url: string, target: string): void => {
  const tab = target === '_blank' ? window.open(url, target) : null;

  if (tab) {
    tab.opener = null;
    return;
  }

  // The browser may block the new tab, because the press was a while ago
  window.location.assign(url);
};

/** A hidden frame keeps this page in place in browsers that don't know the app. */
const openApp = (url: string): void => {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.src = url;
  document.body.append(frame);
};

/**
 * Opens links to Claude in its app on a computer. The page loses focus when the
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
    const { href, target } = event.currentTarget;
    const isNewTab = event.metaKey || event.ctrlKey || event.shiftKey;

    if (isNewTab || !href.startsWith(websiteOrigin) || !isComputer()) {
      return;
    }

    event.preventDefault();
    setWebsiteUrl(href);

    const timer = setTimeout(() => openWebsite(href, target), appWaitMs);
    window.addEventListener('blur', () => clearTimeout(timer), { once: true });
    openApp(href.replace(websiteOrigin, appOrigin));
  };

  return { openInApp, websiteUrl };
};
