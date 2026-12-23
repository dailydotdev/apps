import type { FeatureDefinition } from '@growthbook/growthbook';
import type { AnonymousUser, LoggedUser } from './user';
import { apiUrl } from './config';
import type { Alerts } from '../graphql/alerts';
import type { RemoteSettings } from '../graphql/settings';
import type { Post } from '../graphql/posts';
import type { Squad } from '../graphql/sources';
import { decrypt } from '../components/crypto';
import type {
  MarketingCta,
  MarketingCtaVariant,
} from '../components/marketing/cta/common';
import type { Feed } from '../graphql/feed';
import type { Continent } from './geo';
import type { EngagementCreative } from './engagementAds';
import type { BootAdEvent } from './bootAdEvents';
import { getStoredConsentHeaders, TCF_COOKIE } from './tcf';
import { BOOT_LOCAL_KEY } from '../contexts/common';

interface NotificationsBootData {
  unreadNotificationsCount: number;
}

export type PostBootData = Pick<
  Post,
  | 'id'
  | 'title'
  | 'commentsPermalink'
  | 'trending'
  | 'summary'
  | 'numUpvotes'
  | 'numComments'
  | 'bookmarked'
  | 'source'
  | 'image'
  | 'createdAt'
  | 'readTime'
  | 'tags'
  | 'permalink'
  | 'author'
  | 'scout'
  | 'commented'
  | 'type'
  | 'flags'
  | 'userState'
>;

export enum BootApp {
  Webapp = 'webapp',
  Companion = 'companion',
  Extension = 'extension',
  Test = 'test',
}

export type AccessToken = { token: string; expiresIn: string };
export type Visit = { sessionId: string; visitId: string };
export type Boot = {
  user: LoggedUser | AnonymousUser;
  accessToken: AccessToken;
  alerts: Alerts;
  visit: Visit;
  notifications: NotificationsBootData;
  settings: RemoteSettings;
  squads: Squad[];
  postData?: PostBootData;
  exp?: {
    f?: string;
    fv?: string;
    e: string[];
    a: string[];
    features?: Record<string, FeatureDefinition>;
  };
  marketingCta?: MarketingCta | null;
  /**
   * Per-variant hint of which marketing CTAs the user is targeted for.
   * Acts as a fetch gate for `useMarketingCtas(variant)` — the dedicated GraphQL
   * query only fires when the variant appears in this list, so the boot payload
   * stays small and lazy-loaded variants don't ping the API for nothing.
   */
  marketingCtaVariants?: MarketingCtaVariant[];
  feeds: Feed[];
  language?: string | null;
  geo: {
    ip?: string;
    region?: string;
    continent?: Continent;
  };
  /** Absent when the API honored `engagement=lazy` */
  engagementCreatives?: EngagementCreative[];
  /** Browser copies of server ad events, absent when there are none */
  adEvents?: BootAdEvent[];
};

export type BootCacheData = Pick<
  Boot,
  | 'user'
  | 'alerts'
  | 'settings'
  | 'postData'
  | 'notifications'
  | 'squads'
  | 'exp'
  | 'feeds'
  | 'geo'
> & {
  lastModifier?: string;
  isAndroidApp?: boolean;
  accessTokenExpiresIn?: AccessToken['expiresIn'];
};

/**
 * Get normalized referrer type from pathname
 * Only returns known referrer identifiers for privacy
 */
const getReferrerType = (pathname?: string): string | undefined => {
  if (pathname?.startsWith('/recruiter')) {
    return 'recruiter';
  }
  return undefined;
};

const getBootURL = (
  app: string,
  url?: string,
  pathname?: string,
  featuresVersion?: string,
) => {
  const appRoute = app === 'companion' ? '/companion' : '';
  const params = new URLSearchParams();
  if (process.env.CURRENT_VERSION) {
    params.append('v', process.env.CURRENT_VERSION);
  }
  // EngagementAdsProvider fetches the creatives once boot lands
  params.append('engagement', 'lazy');
  if (featuresVersion) {
    params.append('fv', featuresVersion);
  }
  if (url) {
    params.append('url', url);
  }
  const referrer = getReferrerType(pathname);
  if (referrer) {
    params.append('referrer', referrer);
  }

  return `${apiUrl}/boot${appRoute}?${params}`;
};

const enrichBootWithFeatures = async (boot: Boot): Promise<Boot> => {
  if (!boot.exp?.f || !process.env.NEXT_PUBLIC_EXPERIMENTATION_KEY) {
    return boot;
  }

  const features = await decrypt(
    boot.exp.f,
    process.env.NEXT_PUBLIC_EXPERIMENTATION_KEY,
    'AES-CBC',
    128,
  );

  return { ...boot, exp: { ...boot.exp, features: JSON.parse(features) } };
};

interface GetBootDataParams {
  app: string;
  url?: string;
  cookies?: string;
  pathname?: string;
  cachedExp?: Boot['exp'];
}

declare global {
  interface Window {
    earlyBoot?: { url: string; response: Promise<Response> };
  }
}

/**
 * Inline script for the document head. It sends the webapp's first boot
 * request while the bundle is still downloading, and `fetchBoot` picks the
 * response up. It has to build the same request as `getBootData`: on any
 * difference in the URL the response is dropped and boot is requested again.
 */
export const getEarlyBootScript = (): string =>
  `(function(){try{
var u=${JSON.stringify(getBootURL(BootApp.Webapp))},b=null,h={app:"${BootApp.Webapp}","Content-Type":"application/json"};
try{b=JSON.parse(localStorage.getItem("${BOOT_LOCAL_KEY}"))}catch(e){}
var x=b&&b.exp;
if(x&&x.fv&&Object.keys(x.features||{}).length)u+="&"+new URLSearchParams({fv:x.fv});
if(location.pathname.indexOf("/recruiter")===0)u+="&referrer=recruiter";
var c=document.cookie.match(/(?:^|; )${TCF_COOKIE}=([^;]+)/);
if(c)h["x-gdpr-consent"]=decodeURIComponent(c[1]);
var r=fetch(u,{method:"GET",credentials:"include",headers:h});
r.catch(function(){});
window.earlyBoot={url:u,response:r};
}catch(e){}})()`;

/**
 * Inline script for the document head. Marks a page opened with a signed-in
 * session in the boot cache, so the prerendered HTML, which is the same for
 * everyone, can leave out signed-out chrome before the first paint.
 */
export const getCachedSessionScript = (): string =>
  `(function(){try{
var u=(JSON.parse(localStorage.getItem("${BOOT_LOCAL_KEY}"))||{}).user;
if(u&&u.id&&u.providers)document.documentElement.classList.add("cached-session");
}catch(e){}})()`;

const takeEarlyBoot = (bootURL: string): Promise<Response> | undefined => {
  const early = globalThis.window?.earlyBoot;

  if (!early) {
    return undefined;
  }

  delete window.earlyBoot;

  return early.url === bootURL ? early.response : undefined;
};

const fetchBoot = async (
  bootURL: string,
  app: string,
  cookies?: string,
): Promise<Boot> => {
  const earlyResponse = await takeEarlyBoot(bootURL);

  if (earlyResponse) {
    return earlyResponse.json();
  }

  // Persisted by the CMP in the euconsent-v2 cookie on a previous page view —
  // the CMP script loads after boot fires, so the live __tcfapi is never
  // available here.
  const res = await fetch(bootURL, {
    method: 'GET',
    credentials: 'include',
    headers: {
      app,
      'Content-Type': 'application/json',
      ...getStoredConsentHeaders(),
      ...(cookies && { Cookie: cookies }),
    },
  });
  return res.json();
};

export async function getBootData({
  app,
  url,
  cookies,
  pathname,
  cachedExp,
}: GetBootDataParams): Promise<Boot> {
  const cached =
    cachedExp?.fv && Object.keys(cachedExp.features ?? {}).length
      ? cachedExp
      : undefined;
  const result = await fetchBoot(
    getBootURL(app, url, pathname, cached?.fv),
    app,
    cookies,
  );

  if (!result.exp || result.exp.f) {
    return enrichBootWithFeatures(result);
  }

  if (cached && cached.fv === result.exp.fv) {
    return {
      ...result,
      exp: { ...result.exp, features: cached.features },
    };
  }

  const fullResult = await fetchBoot(
    getBootURL(app, url, pathname),
    app,
    cookies,
  );
  return enrichBootWithFeatures(fullResult);
}
