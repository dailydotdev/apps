import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { TestBootProvider } from '@dailydotdev/shared/__tests__/helpers/boot';
import loggedUser from '@dailydotdev/shared/__tests__/fixture/loggedUser';
import { oauthPublicClientQueryOptions } from '@dailydotdev/shared/src/lib/oauthApps';
import OAuthConsentPage from '../pages/oauth/consent';

const renderPage = () => {
  jest.mocked(useRouter).mockReturnValue({
    query: { client_id: 'app', scope: 'openid read write publish' },
    asPath: '/oauth/consent',
    isReady: true,
    replace: jest.fn(),
  } as unknown as NextRouter);
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  client.setQueryData(oauthPublicClientQueryOptions('app').queryKey, {
    client_id: 'app',
    client_name: 'Scheduler',
    redirect_uris: [],
  });

  render(
    <TestBootProvider
      client={client}
      auth={{ user: loggedUser, isAuthReady: true }}
    >
      <OAuthConsentPage />
    </TestBootProvider>,
  );
};

const allow = async (): Promise<{ accept: boolean; scope?: string }> => {
  fireEvent.click(await screen.findByRole('button', { name: 'Allow' }));
  await waitFor(() =>
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/auth/oauth2/consent'),
      expect.anything(),
    ),
  );
  const call = jest
    .mocked(global.fetch)
    .mock.calls.find(([url]) => String(url).includes('/oauth2/consent'));

  return JSON.parse(call?.[1]?.body as string);
};

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 400,
    json: async () => ({}),
  });
});

it('does not grant publishing unless the person turns it on', async () => {
  renderPage();

  expect(
    await screen.findByRole('checkbox', { name: /Publish posts as you/ }),
  ).not.toBeChecked();
  expect(await allow()).toMatchObject({
    accept: true,
    scope: 'openid read write',
  });
});

it('grants publishing when the person turns it on', async () => {
  renderPage();

  fireEvent.click(
    await screen.findByRole('checkbox', { name: /Publish posts as you/ }),
  );

  expect((await allow()).scope?.split(' ')).toContain('publish');
});
