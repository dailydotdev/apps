import React from 'react';
import { render, screen } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import defaultUser from '../../../../../__tests__/fixture/loggedUser';
import { TestBootProvider } from '../../../../../__tests__/helpers/boot';
import type { Squad } from '../../../../graphql/sources';
import {
  SourceMemberRole,
  SourcePermissions,
} from '../../../../graphql/sources';
import { SquadPageContextProvider } from '../../SquadPageContext';
import { SquadManageSection } from '../../lib/routes';
import { SquadManagePage } from './SquadManagePage';

const renderSection = (features: Partial<Squad['features']>) =>
  render(
    <TestBootProvider client={new QueryClient()} auth={{ user: defaultUser }}>
      <SquadPageContextProvider
        squad={
          {
            id: 'squad1',
            handle: 'acme',
            name: 'Acme',
            features,
            flags: { company: true },
            currentMember: {
              role: SourceMemberRole.Admin,
              seat: false,
              permissions: [SourcePermissions.Edit],
            },
          } as unknown as Squad
        }
        isViewerReady
      >
        <SquadManagePage section={SquadManageSection.Agent} />
      </SquadPageContextProvider>
    </TestBootProvider>,
  );

it('should let the admin of a free company page connect their agent', async () => {
  renderSection({});

  expect(
    await screen.findByText('Run Acme from your agent'),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Get an API token' }),
  ).toBeInTheDocument();
  expect(screen.getByText('See plans')).toBeInTheDocument();
  expect(
    screen.queryByText('Boost posts from the page wallet'),
  ).not.toBeInTheDocument();
});

it('should offer a seat to the admin of a page on a plan', async () => {
  renderSection({ products: true, links: true });

  expect(await screen.findByText('Give yourself a seat')).toBeInTheDocument();
  expect(
    screen.getByText('Boost posts from the page wallet'),
  ).toBeInTheDocument();
});
