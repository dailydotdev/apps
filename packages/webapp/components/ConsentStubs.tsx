/* eslint-disable no-underscore-dangle -- _iub is iubenda's mandated global */
import { useEffect } from 'react';
import { useAuthContext } from '@dailydotdev/shared/src/contexts/AuthContext';
import { isIOSNative } from '@dailydotdev/shared/src/lib/func';
import { requiresCertifiedCmp } from '@dailydotdev/shared/src/lib/geo';
import { GPP_STUB_SOURCE, TCF_STUB_SOURCE } from './cmpStubs';

type ConsentApiWindow = typeof globalThis & {
  __tcfapi?: unknown;
  __gpp?: unknown;
  _iub?: Record<string, unknown>;
};

// runs synchronously on append
const runInline = (source: string): void => {
  const script = document.createElement('script');
  script.text = source;
  document.head.appendChild(script);
};

/**
 * Defines the consent APIs as soon as boot answers. It ships with the app
 * shell, unlike `Iubenda`, whose chunk could arrive after an ad tag has
 * already looked for them.
 *
 * The TCF stub loads only for GDPR-covered visitors: Google's ad tags hold
 * every ad request on any page where `__tcfapi` exists until the CMP delivers
 * a terminal answer, which iubenda only does once the banner is actioned — so
 * a worldwide stub gated ads on consent in countries where no consent is
 * required (and where Google itself requires no CMP). Outside GDPR scope the
 * banner still shows and records preferences; ads just don't wait for it.
 * The GPP stub is scoped the same way for the same reason: `window.__gpp` is
 * another consent API Google's tags can wait on, and the US state laws it
 * carries (enableUspr) apply to US visitors only.
 */
export const ConsentStubs = (): null => {
  const { isAuthReady, geo } = useAuthContext();
  const enabled = isAuthReady && !isIOSNative();
  const withTcf = requiresCertifiedCmp(geo?.region);
  const withGpp = !geo?.region || geo.region === 'US';

  useEffect(() => {
    if (
      !enabled ||
      !process.env.NEXT_PUBLIC_IUBENDA_SITE_ID ||
      !Number(process.env.NEXT_PUBLIC_IUBENDA_POLICY_ID)
    ) {
      return;
    }

    const win = globalThis as ConsentApiWindow;
    // the GPP stub reads from it without checking that it exists
    win._iub = win._iub || {};

    if (withTcf && !win.__tcfapi) {
      runInline(TCF_STUB_SOURCE);
    }
    if (withGpp && !win.__gpp) {
      runInline(GPP_STUB_SOURCE);
    }
  }, [enabled, withTcf, withGpp]);

  return null;
};
