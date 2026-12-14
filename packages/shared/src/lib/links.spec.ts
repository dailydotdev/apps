import {
  getAbsoluteWebappUrl,
  getBuyCoresUrl,
  getPathnameWithQuery,
  getPostPath,
  getRedirectNextPath,
  getSameOriginPath,
  getShortcutIconUrl,
  getSiteIconUrl,
  withHttps,
} from './links';
import { apiUrl } from './config';

describe('lib/links tests', () => {
  it('should return links as https links', () => {
    const urls = {
      'www.google.com': 'https://www.google.com',
      'google.com': 'https://google.com',
      '//google.com': 'https://google.com',
      'http://www.google.com': 'http://www.google.com',
      'https://www.google.com': 'https://www.google.com',
      'ftp://www.google.com': 'https://www.google.com',
    };
    Object.entries(urls).forEach(([input, expected]) => {
      expect(withHttps(input)).toEqual(expected);
    });
  });
});

describe('getPathnameWithQuery', () => {
  it('returns pathname unchanged when params are empty', () => {
    expect(getPathnameWithQuery('/foo', new URLSearchParams())).toBe('/foo');
  });

  it('appends params to a clean pathname', () => {
    const params = new URLSearchParams({ a: '1', b: '2' });
    expect(getPathnameWithQuery('/foo', params)).toBe('/foo?a=1&b=2');
  });

  it('preserves existing query params on the pathname', () => {
    expect(getPathnameWithQuery('/foo?a=1', new URLSearchParams())).toBe(
      '/foo?a=1',
    );
  });

  it('merges existing pathname query with new params', () => {
    const params = new URLSearchParams({ b: '2' });
    expect(getPathnameWithQuery('/foo?a=1', params)).toBe('/foo?a=1&b=2');
  });

  it('lets new params override pathname query on key conflicts', () => {
    const params = new URLSearchParams({ a: '2', b: '3' });
    expect(getPathnameWithQuery('/foo?a=1', params)).toBe('/foo?a=2&b=3');
  });

  it('accepts a string params argument', () => {
    expect(getPathnameWithQuery('/foo?a=1', 'b=2')).toBe('/foo?a=1&b=2');
  });

  it('ignores whitespace-only existing query', () => {
    expect(getPathnameWithQuery('/foo? ', new URLSearchParams())).toBe('/foo');
    expect(getPathnameWithQuery('/foo?   ', 'a=1')).toBe('/foo?a=1');
  });
});

describe('getAbsoluteWebappUrl', () => {
  // The test setup mirrors the webapp, where `webappUrl` is a bare `/`.
  it('resolves the path against the page origin', () => {
    expect(getAbsoluteWebappUrl('tools/docker')).toBe(
      `${globalThis.location.origin}/tools/docker`,
    );
  });

  it('points at the home page without a path', () => {
    expect(getAbsoluteWebappUrl()).toBe(`${globalThis.location.origin}/`);
  });

  it('leaves an absolute webappUrl, as on the extension, alone', () => {
    const previous = process.env.NEXT_PUBLIC_WEBAPP_URL;
    process.env.NEXT_PUBLIC_WEBAPP_URL = 'https://app.daily.dev/';

    try {
      jest.isolateModules(() => {
        // eslint-disable-next-line global-require, @typescript-eslint/no-var-requires
        const links = require('./links');

        expect(links.getAbsoluteWebappUrl('squads/ido')).toBe(
          'https://app.daily.dev/squads/ido',
        );
      });
    } finally {
      process.env.NEXT_PUBLIC_WEBAPP_URL = previous;
    }
  });
});

describe('getPostPath', () => {
  it("should use the slug, on the app's own origin", () => {
    expect(getPostPath({ id: 'p1', slug: 'a-post-p1' })).toBe(
      '/posts/a-post-p1',
    );
  });

  it('should fall back to the id when the post has no slug', () => {
    expect(getPostPath({ id: 'p1' })).toBe('/posts/p1');
  });
});

describe('getBuyCoresUrl', () => {
  it('should send the purchase back to where it started', () => {
    expect(
      getBuyCoresUrl({ origin: 'wallet page cta', next: '/wallet' }),
    ).toMatch(/cores\?origin=wallet\+page\+cta&next=%2Fwallet$/);
  });
});

describe('icon urls', () => {
  it('should keep the minimum size for site icons without a fallback param', () => {
    expect(getSiteIconUrl({ url: 'daily.dev', size: 32 })).toEqual(
      `${apiUrl}/icon?url=daily.dev&size=96`,
    );
  });

  it('should request shortcut icons at the given size without the globe', () => {
    expect(getShortcutIconUrl('https://daily.dev/a?b=c', 32)).toEqual(
      `${apiUrl}/icon?url=${encodeURIComponent(
        'https://daily.dev/a?b=c',
      )}&size=32&fallback=none`,
    );
  });
});

describe('getSameOriginPath', () => {
  it('should keep same-origin paths', () => {
    expect(getSameOriginPath('/following?sort=latest')).toBe(
      '/following?sort=latest',
    );
    expect(getSameOriginPath('/settings#plus')).toBe('/settings#plus');
    expect(getSameOriginPath(`${window.location.origin}/picks/1`)).toBe(
      '/picks/1',
    );
  });

  it('should fall back for targets that leave the origin', () => {
    [
      'https://evil.com',
      'https://evil.com/onboarding',
      '//evil.com',
      '/\\evil.com',
      '\\\\evil.com',
      '\t//evil.com',
      '/.//evil.com',
      '/x/..//evil.com',
      // eslint-disable-next-line no-script-url
      'javascript:alert(1)',
      'data:text/html,hi',
    ].forEach((target) => {
      expect(getSameOriginPath(target)).toBe('/');
    });
  });

  it('should return the fallback for an empty target', () => {
    expect(getSameOriginPath(null)).toBe('/');
    expect(getSameOriginPath(undefined, '')).toBe('');
    expect(getSameOriginPath('https://evil.com', '')).toBe('');
  });
});

describe('getRedirectNextPath', () => {
  it('should keep the path of next and drop its origin', () => {
    expect(
      getRedirectNextPath(new URLSearchParams({ next: '/posts/1?a=1' })),
    ).toBe('/posts/1?a=1');
    expect(
      getRedirectNextPath(new URLSearchParams({ next: 'https://evil.com/x' })),
    ).toBe('/x');
  });

  it('should not return a protocol-relative path', () => {
    expect(
      getRedirectNextPath(new URLSearchParams({ next: '/.//evil.com' })),
    ).toBe('/');
  });
});
