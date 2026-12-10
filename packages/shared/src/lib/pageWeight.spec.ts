import { getPageWeight } from './pageWeight';

const resource = (
  name: string,
  initiatorType: string,
  transferSize: number,
  encodedBodySize = transferSize,
) =>
  ({
    name,
    initiatorType,
    transferSize,
    encodedBodySize,
  }) as PerformanceResourceTiming;

const navigation = { transferSize: 20000 } as PerformanceNavigationTiming;

describe('getPageWeight', () => {
  it('counts a prefetched chunk once and every GraphQL request', () => {
    const chunk = 'https://app.daily.dev/_next/static/chunks/post.js';
    const graphql = 'https://api.daily.dev/graphql';
    const weight = getPageWeight(
      navigation,
      [
        resource(chunk, 'link', 5000),
        resource(chunk, 'script', 0, 5000),
        resource(graphql, 'fetch', 0, 0),
        resource(graphql, 'fetch', 0, 0),
        resource('https://media.daily.dev/image/upload/a', 'img', 3000),
        resource('https://media.daily.dev/image/upload/b', 'img', 0, 900),
        resource('https://app.daily.dev/_next/static/css/a.css', 'link', 700),
        resource('chrome-extension://abc/newtab.js', 'script', 0, 0),
      ],
      1000,
    );

    expect(weight).toEqual({
      total_bytes: 28700,
      document_bytes: 20000,
      js_bytes: 5000,
      css_bytes: 700,
      image_bytes: 3000,
      api_bytes: 0,
      other_bytes: 0,
      requests: 7,
      api_requests: 2,
      cached_requests: 1,
      unmeasured_requests: 2,
      truncated: false,
    });
  });
});
