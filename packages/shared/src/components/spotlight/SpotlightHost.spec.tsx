import React from 'react';
import { render } from '@testing-library/react';
import { useRouter } from 'next/router';
import { useSpotlight } from './SpotlightContext';
import { SpotlightHost } from './SpotlightHost';

jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('next/dynamic', () => () => () => null);
jest.mock('./SpotlightContext', () => ({ useSpotlight: jest.fn() }));

const open = jest.fn();
const replace = jest.fn();

const renderAt = (query: Record<string, string>) => {
  jest.mocked(useRouter).mockReturnValue({
    pathname: '/search/posts',
    query,
    replace,
  } as unknown as ReturnType<typeof useRouter>);
  jest.mocked(useSpotlight).mockReturnValue({
    isOpen: false,
    open,
  } as unknown as ReturnType<typeof useSpotlight>);
  render(<SpotlightHost />);
};

beforeEach(() => jest.clearAllMocks());

it('opens once for an address that asks for it and keeps the rest of it', () => {
  renderAt({ spotlight: '1', utm_medium: 'quick_action' });

  expect(open).toHaveBeenCalledTimes(1);
  expect(replace).toHaveBeenCalledWith(
    { pathname: '/search/posts', query: { utm_medium: 'quick_action' } },
    undefined,
    { shallow: true, scroll: false },
  );
});

it('stays closed on any other address', () => {
  renderAt({ q: 'rust' });

  expect(open).not.toHaveBeenCalled();
  expect(replace).not.toHaveBeenCalled();
});
