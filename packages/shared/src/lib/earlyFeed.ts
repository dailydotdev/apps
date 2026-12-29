import { BOOT_LOCAL_KEY } from '../contexts/common';
// eslint-disable-next-line no-restricted-imports
import { graphqlUrl } from './config';
import { storageWrapper } from './storageWrapper';

const REQUEST_KEY = 'home:feed:request';

declare global {
  interface Window {
    earlyFeed?: { body: string; response: Promise<Response> };
  }
}

/**
 * Inline script for the home page's head, after the early boot one. It repeats
 * the home feed request of the last visit while the bundle is still
 * downloading, and `withEarlyFeed` hands the response to the first feed
 * request, if that turns out to be the same. The saved request is used up, so
 * one the home page stopped making is repeated only once. With an expired token
 * it waits for boot, which renews it.
 */
export const getEarlyFeedScript = (): string =>
  `(function(){try{
var q=JSON.parse(localStorage.getItem("${REQUEST_KEY}")),b=JSON.parse(localStorage.getItem("${BOOT_LOCAL_KEY}"));
if(!q||!b||!b.user||b.user.id!==q.userId)return;
localStorage.removeItem("${REQUEST_KEY}");
var send=function(){return fetch(${JSON.stringify(graphqlUrl)},{method:"POST",credentials:"include",headers:q.headers,body:q.body})};
var ok=b.accessTokenExpiresIn&&new Date(b.accessTokenExpiresIn)-Date.now()>3e5;
var r=ok||!window.earlyBoot?send():window.earlyBoot.response.then(send);
r.then(function(s){return s.clone().json()}).then(function(d){
d.data.page.edges.slice(0,2).forEach(function(e){var p=e.node.post;if(p&&p.image){var i=new Image();i.fetchPriority="high";i.src=p.image}});
}).catch(function(){});
window.earlyFeed={body:q.body,response:r};
}catch(e){}})()`;

const isFirstFeedPage = (body: unknown): body is string =>
  typeof body === 'string' &&
  body.includes('"highlightsLimit"') &&
  body.includes('"after":""');

const saveRequest = (body: string, headers?: HeadersInit): void => {
  try {
    const boot = JSON.parse(storageWrapper.getItem(BOOT_LOCAL_KEY) ?? '{}');
    storageWrapper.setItem(
      REQUEST_KEY,
      JSON.stringify({
        userId: boot.user?.id,
        body,
        headers: Object.fromEntries(new Headers(headers).entries()),
      }),
    );
  } catch {
    // The next visit requests the feed at the usual time.
  }
};

export const withEarlyFeed =
  (send: typeof fetch): typeof fetch =>
  async (input, init) => {
    const body = init?.body;

    if (
      !isFirstFeedPage(body) ||
      globalThis.window?.location.pathname !== '/'
    ) {
      return send(input, init);
    }

    const early = window.earlyFeed;
    delete window.earlyFeed;
    saveRequest(body, init?.headers);

    if (early?.body === body) {
      return early.response.catch(() => send(input, init));
    }

    return send(input, init);
  };
