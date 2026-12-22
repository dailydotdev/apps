import { isRouteSettled } from './routeSettled';

it.each([
  ['a ready route', true, '/posts/[id]', '/posts/1', true],
  ['a plain path', false, '/posts', '/posts', true],
  ['a query to parse', false, '/', '/?utm_source=x', false],
  ['a param to parse', false, '/feeds/[slugOrId]', '/feeds/[slugOrId]', false],
  ['a rewritten path', false, '/search/posts', '/search', false],
])('should tell %s', (_, isReady, pathname, asPath, expected) => {
  expect(isRouteSettled({ isReady, pathname, asPath })).toBe(expected);
});

it('should not settle without a router', () => {
  expect(isRouteSettled(null)).toBe(false);
});
