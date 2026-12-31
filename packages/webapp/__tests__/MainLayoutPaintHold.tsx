import React from 'react';
import type { RenderResult } from '@testing-library/react';
import { render, screen } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import {
  createReadyGrowthBook,
  TestBootProvider,
} from '@dailydotdev/shared/__tests__/helpers/boot';
import type { AuthContextData } from '@dailydotdev/shared/src/contexts/AuthContext';
import loggedUser from '@dailydotdev/shared/__tests__/fixture/loggedUser';
import * as hooks from '@dailydotdev/shared/src/hooks/useViewSize';
import MainLayout from '../components/layouts/MainLayout';

jest.mock('next/router', () => ({
  useRouter: jest.fn(),
}));

// `isPageReady` is forced true under jest, which is exactly the condition that
// never holds on the server. Unmocking it is what makes this file reproduce a
// server render at all.
jest.mock('@dailydotdev/shared/src/lib/constants', () => ({
  ...jest.requireActual('@dailydotdev/shared/src/lib/constants'),
  isTesting: false,
}));

const mockRouter = (route: string, isReady = false) => {
  jest.mocked(useRouter).mockImplementation(
    () =>
      ({
        route,
        pathname: route,
        asPath: route,
        query: {},
        isReady,
        push: jest.fn(),
        replace: jest.fn(),
        events: { on: jest.fn(), off: jest.fn() },
      }) as unknown as NextRouter,
  );
};

describe('MainLayout before boot resolves', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(hooks, 'useViewSize').mockImplementation(() => true);
  });

  const renderLayout = (): RenderResult =>
    render(
      <TestBootProvider
        client={new QueryClient()}
        auth={{ isAuthReady: false, isLoggedIn: false, user: undefined }}
      >
        <MainLayout>
          <p>prerendered page content</p>
        </MainLayout>
      </TestBootProvider>,
    );

  it('keeps prerendered content in the markup so crawlers can read it', () => {
    mockRouter('/posts/[id]');
    renderLayout();

    expect(screen.getByText('prerendered page content')).toBeInTheDocument();
  });

  it('paints prerendered content before boot resolves', () => {
    mockRouter('/posts/[id]');
    renderLayout();

    const content = screen.getByText('prerendered page content');
    expect(content.closest('div.antialiased')).not.toHaveClass('invisible');
  });

  it('still renders nothing for feed-shaped pages', () => {
    mockRouter('/popular');
    renderLayout();

    expect(
      screen.queryByText('prerendered page content'),
    ).not.toBeInTheDocument();
  });
});

describe('MainLayout on a feed-shaped page before boot', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(hooks, 'useViewSize').mockImplementation(() => true);
  });

  it.each([
    { session: 'a still-valid cached session', isCached: true },
    { session: 'no cached session', isCached: false },
  ])('paints before boot with $session: $isCached', ({ isCached }) => {
    mockRouter('/popular', true);
    render(
      <TestBootProvider
        client={new QueryClient()}
        gb={createReadyGrowthBook()}
        auth={{
          isAuthReady: false,
          isAuthReadyOrCached: isCached,
          isLoggedIn: isCached,
          user: isCached ? loggedUser : undefined,
        }}
      >
        <MainLayout>
          <p>feed</p>
        </MainLayout>
      </TestBootProvider>,
    );

    expect(!!screen.queryByText('feed')).toBe(isCached);
  });
});

describe('MainLayout while the router is not ready', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(hooks, 'useViewSize').mockImplementation(() => true);
  });

  const renderLayout = (auth: Partial<AuthContextData>): RenderResult =>
    render(
      <TestBootProvider
        client={new QueryClient()}
        gb={createReadyGrowthBook()}
        auth={auth}
      >
        <MainLayout>
          <p>feed</p>
        </MainLayout>
      </TestBootProvider>,
    );

  const signedOut = {
    isAuthReady: true,
    isAuthReadyOrCached: true,
    isLoggedIn: false,
    user: undefined,
  };

  it.each(['/', '/popular', '/upvoted', '/my-feed'])(
    'holds %s for a signed-out visitor headed to onboarding',
    (route) => {
      mockRouter(route);
      renderLayout(signedOut);

      expect(screen.queryByText('feed')).not.toBeInTheDocument();
    },
  );

  it('paints a feed-shaped page that does not force onboarding when signed out', () => {
    mockRouter('/search');
    renderLayout(signedOut);

    expect(screen.getByText('feed')).toBeInTheDocument();
  });

  it('paints a cached session', () => {
    mockRouter('/popular');
    renderLayout({
      isAuthReady: false,
      isAuthReadyOrCached: true,
      isLoggedIn: true,
      user: loggedUser,
    });

    expect(screen.getByText('feed')).toBeInTheDocument();
  });
});
