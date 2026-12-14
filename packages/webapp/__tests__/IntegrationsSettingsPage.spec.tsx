import React from 'react';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  createReadyGrowthBook,
  TestBootProvider,
} from '@dailydotdev/shared/__tests__/helpers/boot';
import loggedUser from '@dailydotdev/shared/__tests__/fixture/loggedUser';
import * as integrationsQuery from '@dailydotdev/shared/src/hooks/integrations/useIntegrationsQuery';
import { LogEvent, Origin } from '@dailydotdev/shared/src/lib/log';
import { LazyModal } from '@dailydotdev/shared/src/components/modals/common/types';
import { FeedbackCategory } from '@dailydotdev/shared/src/graphql/feedback';
import IntegrationsPage from '../pages/settings/customization/integrations';

const mockOpenModal = jest.fn();
const logEvent = jest.fn();

jest.mock('@dailydotdev/shared/src/hooks/useLazyModal', () => ({
  ...jest.requireActual('@dailydotdev/shared/src/hooks/useLazyModal'),
  useLazyModal: () => ({ openModal: mockOpenModal, closeModal: jest.fn() }),
}));

const raycastUrl = 'https://www.raycast.com/nimrod_kramer/daily-dev';

beforeEach(() => {
  jest.restoreAllMocks();
  mockOpenModal.mockReset();
  logEvent.mockReset();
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
      log={{ logEvent }}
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

  const link = screen.getByRole('link', { name: 'Install' });
  expect(link).toHaveAttribute('href', raycastUrl);
  expect(screen.getByRole('button', { name: 'Coming soon' })).toBeDisabled();

  fireEvent.click(link);
  expect(logEvent).toHaveBeenCalledWith({
    event_name: LogEvent.StartAddingIntegration,
    target_id: 'raycast',
    extra: JSON.stringify({ origin: Origin.Settings }),
  });
});

it('waits for the connected integrations before listing the others', () => {
  jest.spyOn(integrationsQuery, 'useIntegrationsQuery').mockReturnValue({
    data: undefined,
    isPending: true,
  } as unknown as integrationsQuery.UseIntegrationsQuery);
  renderPage();

  expect(screen.queryByText('Zapier')).not.toBeInTheDocument();
  expect(screen.queryByText('Missing an integration?')).not.toBeInTheDocument();
});

it('opens the feedback modal as a feature request to ask for a missing integration', () => {
  renderPage();

  fireEvent.click(screen.getByRole('button', { name: 'Request' }));

  expect(mockOpenModal).toHaveBeenCalledWith({
    type: LazyModal.Feedback,
    props: {
      initialCategory: FeedbackCategory.FeatureRequest,
      initialDescription: 'Integration request: ',
    },
  });
});
