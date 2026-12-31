import React from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import defaultUser from '../../../../../__tests__/fixture/loggedUser';
import { TestBootProvider } from '../../../../../__tests__/helpers/boot';
import type { Squad } from '../../../../graphql/sources';
import { SourceMemberRole } from '../../../../graphql/sources';
import type { SquadFreeBoost } from '../../../../graphql/squadFreeBoost';
import {
  squadFreeBoostQueryOptions,
  SquadFreeBoostStatus,
} from '../../../../graphql/squadFreeBoost';
import type { SquadSubscription } from '../../../../graphql/squadSubscription';
import {
  squadSubscriptionQueryOptions,
  startupsCashbackPromoQueryOptions,
} from '../../../../graphql/squadSubscription';
import { SquadPageContextProvider } from '../../SquadPageContext';
import { SquadPlanWidget } from './SquadPlanWidget';

const squad = {
  id: 'squad1',
  handle: 'acme',
  name: 'Acme',
  features: {},
  flags: { company: true },
  currentMember: { role: SourceMemberRole.Admin, permissions: [] },
} as unknown as Squad;

const renderWidget = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  const options = { user: defaultUser, sourceId: squad.id };
  client.setQueryData(squadSubscriptionQueryOptions(options).queryKey, {
    plan: null,
  } as SquadSubscription);
  client.setQueryData(squadFreeBoostQueryOptions(options).queryKey, {
    status: SquadFreeBoostStatus.Available,
  } as SquadFreeBoost);
  client.setQueryData(startupsCashbackPromoQueryOptions().queryKey, null);

  render(
    <TestBootProvider client={client} auth={{ user: defaultUser }}>
      <SquadPageContextProvider squad={squad} isViewerReady>
        <SquadPlanWidget />
      </SquadPageContextProvider>
    </TestBootProvider>,
  );
};

it('should not sell API posting, which is free, as part of the plan', async () => {
  renderWidget();

  expect(
    await screen.findByText('What the Startup plan adds for Acme:'),
  ).toBeInTheDocument();
  expect(screen.queryByText(/API.*post/i)).not.toBeInTheDocument();
});
