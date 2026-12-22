import type { NextRouter } from 'next/router';

/**
 * Whether `pathname` and `query` are final. `isReady` lands a low-priority
 * render after hydration, which every update of the page's start holds back,
 * but a plain path with no params has nothing left to parse until then.
 */
export const isRouteSettled = (
  router?: Pick<NextRouter, 'isReady' | 'pathname' | 'asPath'> | null,
): boolean => {
  if (!router) {
    return false;
  }

  const { isReady, pathname, asPath } = router;

  return (
    isReady || (!!pathname && !pathname.includes('[') && asPath === pathname)
  );
};
