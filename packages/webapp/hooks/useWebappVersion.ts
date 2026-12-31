import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import type { ParsedUrlQuery } from 'querystring';
import { isAndroidNative, isIOSNative } from '@dailydotdev/shared/src/lib/func';

const getVersion = (query: ParsedUrlQuery): string | undefined => {
  if (isIOSNative()) {
    return 'ios';
  }
  // The app before this one has no bridge and is only known by its address,
  // which a full load after signing in no longer carries.
  if (isAndroidNative() || query.android) {
    return 'android';
  }
  if (query.pwa) {
    return 'pwa';
  }
  return undefined;
};

export default function useWebappVersion(): string | undefined {
  const { query } = useRouter();
  const [version, setVersion] = useState<string>();

  useEffect(() => {
    if (!version) {
      setVersion(getVersion(query));
    }
  }, [query, version]);

  return version;
}
