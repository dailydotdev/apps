import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { TestBootProvider } from '../../../../__tests__/helpers/boot';
import { mockGraphQL } from '../../../../__tests__/helpers/graphql';
import { defaultQueryClientTestingConfig } from '../../../../__tests__/helpers/tanstack-query';
import defaultFeedPage from '../../../../__tests__/fixture/feed';
import loggedUser from '../../../../__tests__/fixture/loggedUser';
import Feed from '../../../components/Feed';
import { SharedFeedPage } from '../../../components/utilities';
import { ANONYMOUS_FEED_QUERY } from '../../../graphql/feed';
import type { AgentstoreAgent } from '../graphql';
import {
  agentstoreAgentsQueryOptions,
  agentstoreConnectedToolsQueryOptions,
} from '../graphql';

jest.mock('../hooks/useAgentstoreEnabled', () => ({
  useAgentstoreEnabled: () => true,
}));

const createAgent = (id: string): AgentstoreAgent => ({
  id,
  name: `Agent ${id}`,
  promise: `Promise ${id}`,
  category: 'games',
  stage: 'new',
  image: 'https://media.daily.dev/cover.webp',
  color: null,
  rating: null,
  ratings: 0,
  helped: 0,
  author: null,
  source: null,
  current: { prompts: [], needs: [] },
  install: null,
});

it('keeps the setup dialog open when the feed drops the Agent someone just got', async () => {
  jest
    .mocked(useRouter)
    .mockReturnValue({ pathname: '/', query: {} } as unknown as NextRouter);
  const client = new QueryClient(defaultQueryClientTestingConfig);
  const agent = createAgent('one');
  const { queryKey } = agentstoreAgentsQueryOptions(loggedUser);
  client.setQueryData(queryKey, [agent]);
  client.setQueryData(
    agentstoreConnectedToolsQueryOptions(loggedUser).queryKey,
    [],
  );
  const variables = { first: 7, loggedIn: true, after: '', columns: 1 };
  mockGraphQL({
    request: { query: ANONYMOUS_FEED_QUERY, variables },
    result: { data: { page: defaultFeedPage } },
  });

  render(
    <TestBootProvider client={client} auth={{ user: loggedUser }}>
      <Feed
        feedQueryKey={['feed']}
        feedName={SharedFeedPage.MyFeed}
        query={ANONYMOUS_FEED_QUERY}
        variables={variables}
        disableAds
      />
    </TestBootProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Get Agent one' }));
  expect(await screen.findByRole('dialog')).toBeInTheDocument();

  act(() => {
    client.setQueryData(queryKey, [
      {
        ...agent,
        install: {
          tool: 'codex',
          servicesConnectedAt: null,
          firstResultAt: '2026-12-01T00:00:00.000Z',
        },
      },
    ]);
  });

  await waitFor(() =>
    expect(screen.queryByText('Promise one')).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});
