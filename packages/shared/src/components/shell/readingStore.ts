import { useSyncExternalStore } from 'react';
import type { Post } from '../../graphql/posts';
import { WebKitMessageHandlers } from '../../lib/ios';
import { hasNativeHandler, postNativeMessage } from '../../lib/nativeBridge';
import { getAbsoluteWebappUrl } from '../../lib/links';
import { publicApiUrl } from '../../lib/config';

// The article the wrapper shows behind the post while the post page is the
// reading drawer. The wrapper reports the page's state as it changes.
export interface ReadingArticle {
  url?: string;
  title?: string;
  canGoBack?: boolean;
  canGoForward?: boolean;
  loading?: boolean;
  secure?: boolean;
  // Why the page is blank: a load that failed before it drew anything.
  error?: string;
}

export interface ReadingState {
  open: boolean;
  article: ReadingArticle;
  // The post is lifted off the card, clearly above the article.
  up?: boolean;
  // Opened from a feed card: the post page was never a step of its own, so
  // the drawer owns no history entry and leaving it leaves the post.
  fromFeed?: boolean;
}

export enum ReadingAction {
  Open = 'open',
  Close = 'close',
  Touch = 'touch',
  Reload = 'reload',
  Back = 'back',
  Forward = 'forward',
  External = 'external',
  // The Open links in setting, for the wrapper to mirror into the system
  // Settings; it reports a change made there as the event below.
  Preference = 'preference',
}

export enum ReadingEvent {
  State = 'reading-state',
  Scroll = 'reading-scroll',
  Link = 'reading-link',
  Preference = 'reading-preference',
}

const closed: ReadingState = { open: false, article: {} };
let state = closed;
const listeners = new Set<() => void>();

const set = (next: ReadingState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const supportsReading = (): boolean =>
  hasNativeHandler(WebKitMessageHandlers.Reading);

export const postReading = (
  action: ReadingAction,
  payload: Record<string, unknown> = {},
): void => {
  postNativeMessage(WebKitMessageHandlers.Reading, { action, ...payload });
};

export const isReadingOpen = (): boolean => state.open;

// A member who turned in-app links off gets the system browser, never the
// wrapper's own browser view.
export const openInSystemBrowser = (url: string): boolean =>
  postNativeMessage(WebKitMessageHandlers.Reading, {
    action: ReadingAction.External,
    url,
  });

// The app's own pages are linked as daily.dev and app.daily.dev whatever
// origin serves them, so both count as inside along with the page's own.
const appHosts = (): string[] =>
  [
    'daily.dev',
    'app.daily.dev',
    globalThis.location?.host,
    new URL(getAbsoluteWebappUrl()).host,
  ].filter(Boolean) as string[];

// A web link that leaves the app: not one of its own pages, not a sign-in
// or share hand-off that belongs to the destination.
export const isOutsideLink = (anchor: HTMLAnchorElement): boolean =>
  /^https?:$/.test(anchor.protocol) && !appHosts().includes(anchor.host);

// The post behind a redirect link (`api.daily.dev/r/<id>`): the redirect only
// counts the read when it can tell who is reading.
export const getRedirectPostId = (anchor: HTMLAnchorElement): string | null => {
  if (!publicApiUrl || anchor.host !== new URL(publicApiUrl).host) {
    return null;
  }
  return anchor.pathname.match(/^\/r\/([^/]+)\/?$/)?.[1] ?? null;
};

const shareIntents =
  /^(?:[a-z0-9-]+\.)?(?:twitter\.com|x\.com|facebook\.com|linkedin\.com|reddit\.com|wa\.me|whatsapp\.com|t\.me|telegram\.me)$/;

export const isShareLink = (anchor: HTMLAnchorElement): boolean =>
  shareIntents.test(anchor.host);

// A sheet, menu or dialog standing over the page. Each of them closes on
// Escape: the drawers and Radix listen on the document, a modal on its
// focused content.
const layerSelector =
  '[role="dialog"], [role="menu"], .ReactModal__Overlay, [data-radix-popper-content-wrapper]';

export const hasOpenLayer = (): boolean =>
  !!document.querySelector(layerSelector);

export const setReadingOpen = (
  open: boolean,
  url?: string,
  fromFeed = false,
): void => set(open ? { open, article: { url }, fromFeed } : closed);

export const setReadingUp = (up: boolean): void => {
  if (!state.open || !!state.up === up) {
    return;
  }
  set({ ...state, up });
};

export const updateReadingArticle = (article: ReadingArticle): void => {
  if (!state.open) {
    return;
  }
  set({ ...state, article: { ...state.article, ...article } });
};

// The wrappers' back press: the drawer owns one history entry, so leaving
// it is a history pop. Reached from a feed card it owns none, and the press
// goes to history as it would on the post page, back to the feed.
export const requestReadingClose = (): boolean => {
  if (!state.open || state.fromFeed) {
    return false;
  }
  globalThis.history.back();
  return true;
};

// The drawer's own close (the X, a link in the article to a page of the
// app): the post page stays, so from a feed card nothing in history moves.
export const closeReading = (): void => {
  if (state.fromFeed) {
    set(closed);
    return;
  }
  requestReadingClose();
};

// Read on a feed card: the shell routes to the post page, which opens the
// article behind itself on arrival, the same drawer as Read on the post.
// The card's copy of the post draws the drawer until the page has its own.
type FeedOpener = (post: Post, url: string) => void;

let feedOpener: FeedOpener | null = null;
let pendingOpen: { post: Post; url: string } | null = null;

export const setFeedReadingOpener = (opener: FeedOpener | null): void => {
  feedOpener = opener;
};

export const openReadingFromFeed = (post: Post, url: string): boolean => {
  if (!feedOpener) {
    return false;
  }
  feedOpener(post, url);
  return true;
};

export const queueReadingOpen = (post: Post, url: string): void => {
  pendingOpen = { post, url };
};

export const peekReadingOpen = (idOrSlug: string): Post | null => {
  const post = pendingOpen?.post;
  return post && (post.id === idOrSlug || post.slug === idOrSlug) ? post : null;
};

export const takeReadingOpen = (postId: string): string | null => {
  const pending = pendingOpen;
  pendingOpen = null;
  return pending?.post.id === postId ? pending.url : null;
};

export const useReading = (): ReadingState =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => closed,
  );
