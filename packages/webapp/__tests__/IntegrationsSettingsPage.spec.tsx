import React from 'react';
import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import {
  createReadyGrowthBook,
  TestBootProvider,
} from '@dailydotdev/shared/__tests__/helpers/boot';
import loggedUser from '@dailydotdev/shared/__tests__/fixture/loggedUser';
import * as integrationsQuery from '@dailydotdev/shared/src/hooks/integrations/useIntegrationsQuery';
import IntegrationsPage from '../pages/settings/customization/integrations';

const raycastUrl = 'https://www.raycast.com/nimrod_kramer/daily-dev';

beforeEach(() => {
  jest.restoreAllMocks();
  jest.spyOn(integrationsQuery, 'useIntegrationsQuery').mockReturnValue({
    data: [],
  } as unknown as integrationsQuery.UseIntegrationsQuery);
});

const renderPage = (listings?: Record<string, string>) => {
  const gb = createReadyGrowthBook();
  if (listings) {
    gb.setFeatures({ integration_listings: { defaultValue: listings } });
  }

  render(
    <TestBootProvider
      client={new QueryClient()}
      auth={{ user: loggedUser, isAuthReady: true }}
      gb={gb}
    >
      <IntegrationsPage />
    </TestBootProvider>,
  );
};

it('shows Zapier and Raycast as coming soon until their listings are set', () => {
  renderPage();

  const buttons = screen.getAllByRole('button', { name: 'Coming soon' });
  expect(buttons).toHaveLength(2);
  buttons.forEach((button) => expect(button).toBeDisabled());
  expect(screen.getByText('Zapier')).toBeInTheDocument();
  expect(screen.getByText('Raycast')).toBeInTheDocument();
});

it('links to a listing once its URL is set', () => {
  renderPage({ zapier: '', raycast: raycastUrl });

  expect(screen.getByRole('link', { name: 'Install' })).toHaveAttribute(
    'href',
    raycastUrl,
  );
  expect(screen.getByRole('button', { name: 'Coming soon' })).toBeDisabled();
});
