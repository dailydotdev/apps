import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { TestBootProvider } from '@dailydotdev/shared/__tests__/helpers/boot';
import { AuthTriggers } from '@dailydotdev/shared/src/lib/auth';
import { publicApiUrl } from '@dailydotdev/shared/src/lib/config';
import OAuthLoginPage from '../pages/oauth/login';

const replace = jest.fn();
const showLogin = jest.fn();

const claude = 'https://claude.ai/callback';

const renderPage = (resources: string[], redirect: string) => {
  const params = new URLSearchParams({
    client_id: 'app',
    redirect_uri: redirect,
  });
  resources.forEach((resource) =>
    params.append('resource', `${publicApiUrl}${resource}`),
  );
  window.history.replaceState(null, '', `/oauth/login?${params}`);
  jest
    .mocked(useRouter)
    .mockReturnValue({ replace, query: {} } as unknown as NextRouter);

  render(
    <TestBootProvider
      client={new QueryClient()}
      auth={{ user: undefined, isAuthReady: true, showLogin }}
    >
      <OAuthLoginPage />
    </TestBootProvider>,
  );
};

beforeEach(() => {
  jest.clearAllMocks();
});

it('sends an Agentstore sign-in to its own sign-up', async () => {
  renderPage(['/mcp/agentstore'], claude);

  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith(
      `/agents/signup${window.location.search}`,
    ),
  );
  expect(showLogin).not.toHaveBeenCalled();
});

it.each([
  ['daily.dev’s own server', ['/mcp'], claude],
  ['it next to Agentstore', ['/mcp', '/mcp/agentstore'], claude],
  ['nothing', [], claude],
  [
    'Agentstore, from an address we don’t know',
    ['/mcp/agentstore'],
    'https://app.example/callback',
  ],
])(
  'keeps the usual login for an app that asks for %s',
  async (_, resources, redirect) => {
    renderPage(resources, redirect);

    await waitFor(() =>
      expect(showLogin).toHaveBeenCalledWith({ trigger: AuthTriggers.OAuth }),
    );
    expect(replace).not.toHaveBeenCalled();
  },
);
