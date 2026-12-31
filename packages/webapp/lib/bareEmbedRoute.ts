/**
 * Pages under `/dev/*` are internal review surfaces that don't need the
 * full app shell (BootDataProvider, Serwist offline page, auth, etc.).
 * They hit production APIs that won't accept localhost cookies, so we
 * short-circuit to a minimal QueryClient-only tree.
 */
const isDevReviewRoute = (pathname: string | undefined): boolean =>
  !!pathname && pathname.startsWith('/dev/');

const androidRoutes = ['/android/handoff', '/android/session'];

/**
 * `/embed/mf` is loaded as an iframe by the extension and
 * must load as fast as possible, and `/embed/chatgpt/post` renders inside
 * ChatGPT. They need none of the app shell (boot, auth,
 * providers), so they share the minimal short-circuit tree. The Android
 * app's sign-in pages only pass through, and must not wait for any of it.
 */
export const isBareEmbedRoute = (pathname: string | undefined): boolean =>
  isDevReviewRoute(pathname) ||
  pathname === '/embed/mf' ||
  pathname === '/embed/chatgpt/post' ||
  (!!pathname && androidRoutes.includes(pathname));
