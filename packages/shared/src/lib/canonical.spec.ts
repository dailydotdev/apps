import type { BaseRouter } from 'next/dist/shared/lib/router/router';
import { canonicalFromRouter } from './canonical';

const getCanonical = (asPath: string, query = {}): string =>
  canonicalFromRouter({ asPath, query } as BaseRouter);

it('should leave out what comes after a #, such as the name in an invite', () => {
  expect(getCanonical('/agents/invite/VJ83B8NN#Dana')).toEqual(
    'https://daily.dev/agents/invite/VJ83B8NN',
  );
  expect(getCanonical('/search#top', { q: 'react' })).toEqual(
    'https://daily.dev/search?q=react',
  );
});
