import {
  getResizedImageUrl,
  getResponsiveImageSrcSet,
  isImageUrl,
  isPlaceholderImage,
} from './image';

describe('isPlaceholderImage', () => {
  it('returns true for API placeholder images', () => {
    expect(
      isPlaceholderImage(
        'https://media.daily.dev/image/upload/f_auto/v1/placeholders/3',
      ),
    ).toBe(true);
  });

  it('returns true for frontend fallback placeholder image', () => {
    expect(
      isPlaceholderImage(
        'https://media.daily.dev/image/upload/s--P4t4XyoV--/f_auto/v1722860399/public/Placeholder%2001',
      ),
    ).toBe(true);
  });

  it('returns true for capitalized Placeholder in URL', () => {
    expect(
      isPlaceholderImage(
        'https://media.daily.dev/image/upload/f_auto/v1/public/Placeholder-image',
      ),
    ).toBe(true);
  });

  it('returns false for non-placeholder images', () => {
    expect(
      isPlaceholderImage(
        'https://media.daily.dev/image/upload/f_auto/v1/public/real-image',
      ),
    ).toBe(false);
  });

  it('returns false for other domains and invalid urls', () => {
    expect(
      isPlaceholderImage(
        'https://example.com/image/upload/f_auto/placeholders/3',
      ),
    ).toBe(false);
    expect(isPlaceholderImage('not-a-url')).toBe(false);
  });
});

describe('isImageUrl', () => {
  it('matches image file extensions with query strings and fragments', () => {
    expect(isImageUrl('https://example.com/screenshot.PNG?width=800#top')).toBe(
      true,
    );
    expect(isImageUrl('https://example.com/photo.avif')).toBe(true);
    expect(isImageUrl('https://example.com/icon.svg')).toBe(true);
  });

  it('matches daily media and Cloudinary image URLs without extensions', () => {
    expect(
      isImageUrl('https://media.daily.dev/image/upload/f_auto/v1/posts/abc'),
    ).toBe(true);
    expect(
      isImageUrl('https://res.cloudinary.com/daily-now/image/upload/abc'),
    ).toBe(true);
    expect(
      isImageUrl('https://daily-now-res.cloudinary.com/image/upload/abc'),
    ).toBe(true);
  });

  it('matches protocol-relative and relative image URLs', () => {
    expect(isImageUrl('//cdn.example.com/image.webp')).toBe(true);
    expect(isImageUrl('/uploads/image.jpg?raw=1')).toBe(true);
    expect(isImageUrl('../assets/image.gif')).toBe(true);
  });

  it('rejects non-image URLs', () => {
    expect(isImageUrl('https://example.com/articles/123')).toBe(false);
    expect(
      isImageUrl('https://res.cloudinary.com/daily-now/raw/upload/abc'),
    ).toBe(false);
  });

  it.each([
    'https://media.daily.dev/video/upload/v1/posts/clip.mp4',
    'https://media.daily.dev/video/upload/v1/posts/clip',
    'https://media.daily.dev/raw/upload/v1/posts/document',
  ])('rejects non-image daily media URLs: %s', (url) => {
    expect(isImageUrl(url)).toBe(false);
  });
});

describe('getResizedImageUrl', () => {
  const resized = (transformation: string, path: string) =>
    `https://media.daily.dev/image/upload/${transformation}/${path}`;

  it('swaps a signed upload for the unsigned allowlisted width', () => {
    expect(
      getResizedImageUrl(
        'https://media.daily.dev/image/upload/s---xy_OAwk--/f_auto,q_auto/v1703781380/avatars/avatar_1',
        96,
      ),
    ).toBe(
      resized('c_fill,f_auto,q_auto,w_96', 'v1703781380/avatars/avatar_1'),
    );
    expect(
      getResizedImageUrl(
        'https://media.daily.dev/image/upload/s--COeiQtov--/f_auto/v1704465510/squads/daily_updates',
        192,
      ),
    ).toBe(
      resized('c_fill,f_auto,q_auto,w_192', 'v1704465510/squads/daily_updates'),
    );
  });

  it('swaps an unsigned upload', () => {
    expect(
      getResizedImageUrl(
        'https://media.daily.dev/image/upload/f_auto,q_auto/v1/posts/abc',
        480,
      ),
    ).toBe(resized('c_limit,f_auto,q_auto,w_480', 'v1/posts/abc'));
  });

  it('swaps an upload stored without a version or folder', () => {
    expect(
      getResizedImageUrl(
        'https://media.daily.dev/image/upload/s--zW--/f_auto/q_auto/advertiser_bar_icon.svg',
        320,
      ),
    ).toBe(resized('c_limit,f_auto,q_auto,w_320', 'advertiser_bar_icon.svg'));
  });

  it('resizes an upload stored without a transformation', () => {
    expect(
      getResizedImageUrl(
        'https://media.daily.dev/image/upload/v1682322243/avatars/avatar_1.jpg',
        96,
      ),
    ).toBe(
      resized('c_fill,f_auto,q_auto,w_96', 'v1682322243/avatars/avatar_1.jpg'),
    );
  });

  it('keeps the first-frame still of a GIF upload', () => {
    expect(
      getResizedImageUrl(
        'https://media.daily.dev/image/upload/s--5Nzl20I3--/f_auto,pg_1/v1794208461/squads/abc',
        96,
      ),
    ).toBe(resized('c_fill,f_auto,pg_1,q_auto,w_96', 'v1794208461/squads/abc'));
  });

  it.each([
    'https://media.daily.dev/image/upload/t_logo,f_auto/v1/logos/hn',
    'https://media.daily.dev/image/upload/f_auto/public/squad_tour0',
    'https://lh3.googleusercontent.com/a-/abc=s96-c',
    '',
  ])('keeps %p as is', (url) => {
    expect(getResizedImageUrl(url, 320)).toBe(url);
  });
});

describe('getResponsiveImageSrcSet', () => {
  it('lists the allowlisted widths and the original', () => {
    expect(
      getResponsiveImageSrcSet(
        'https://media.daily.dev/image/upload/f_auto,q_auto/v1/posts/abc',
      ),
    ).toBe(
      [
        'https://media.daily.dev/image/upload/c_limit,f_auto,q_auto,w_320/v1/posts/abc 320w',
        'https://media.daily.dev/image/upload/c_limit,f_auto,q_auto,w_480/v1/posts/abc 480w',
        'https://media.daily.dev/image/upload/c_limit,f_auto,q_auto,w_640/v1/posts/abc 640w',
        'https://media.daily.dev/image/upload/c_limit,f_auto,q_auto,w_720/v1/posts/abc 720w',
        'https://media.daily.dev/image/upload/f_auto,q_auto/v1/posts/abc 800w',
      ].join(', '),
    );
  });

  it('adds the 16:9 320px YouTube thumbnail', () => {
    expect(
      getResponsiveImageSrcSet(
        'https://i.ytimg.com/vi/is-EGZyc8qM/sddefault.jpg',
      ),
    ).toBe(
      'https://i.ytimg.com/vi/is-EGZyc8qM/mqdefault.jpg 320w, https://i.ytimg.com/vi/is-EGZyc8qM/sddefault.jpg 640w',
    );
  });

  it.each([
    undefined,
    'https://media.daily.dev/image/upload/t_logo,f_auto/v1/logos/hn',
    'https://example.com/cover.jpg',
  ])('has none for %p', (url) => {
    expect(getResponsiveImageSrcSet(url)).toBeUndefined();
  });
});
