import { useEffect, useState } from 'react';

/**
 * Reads what a link carries after its # and takes it out of the address, so
 * no script on the page can record it. It stays in this tab for a refresh or
 * a sign-in that leaves the page.
 */
export const usePrivateHash = (key: string): string | undefined => {
  const [value, setValue] = useState<string>();

  useEffect(() => {
    const { hash, pathname, search } = window.location;
    let found: string | undefined;

    try {
      found = decodeURIComponent(hash.slice(1));
    } catch {
      found = undefined;
    }

    if (hash) {
      const url = `${pathname}${search}`;
      window.history.replaceState(
        { ...window.history.state, url, as: url },
        '',
        url,
      );
    }

    try {
      if (found) {
        window.sessionStorage.setItem(key, found);
      } else {
        found = window.sessionStorage.getItem(key) ?? undefined;
      }
    } catch {
      // Without storage the page still works until it is refreshed.
    }

    setValue(found);
  }, [key]);

  return value;
};
