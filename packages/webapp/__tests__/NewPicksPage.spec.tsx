import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import nock from 'nock';
import { del, get, set } from 'idb-keyval';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import {
  createReadyGrowthBook,
  TestBootProvider,
} from '@dailydotdev/shared/__tests__/helpers/boot';
import { mockGraphQL } from '@dailydotdev/shared/__tests__/helpers/graphql';
import { waitForNock } from '@dailydotdev/shared/__tests__/helpers/utilities';
import loggedUser from '@dailydotdev/shared/__tests__/fixture/loggedUser';
import {
  MY_CURRENT_PICKS_QUERY,
  PICKS_QUERY,
  PICKS_SUGGESTIONS_QUERY,
  UPSERT_PICKS_MUTATION,
} from '@dailydotdev/shared/src/graphql/picks';
import type { Picks } from '@dailydotdev/shared/src/graphql/picks';
import { LogEvent, Origin } from '@dailydotdev/shared/src/lib/log';
import { PersistentContextKeys } from '@dailydotdev/shared/src/hooks/usePersistentContext';
import NewPicksPage from '../pages/picks/new';

const mockOpenShareSheet = jest.fn();
jest.mock('@dailydotdev/shared/src/hooks/picks/useSharePicks', () => ({
  useSharePicks: () => ({ openShareSheet: mockOpenShareSheet }),
}));

const replace = jest.fn();
const logEvent = jest.fn();

const post = (n: number) => ({
  id: `p${n}`,
  title: `Post ${n}`,
  image: `https://img/${n}.png`,
  permalink: `https://dly.to/p${n}`,
  commentsPermalink: `https://app/posts/p${n}`,
  type: 'article',
});
const suggestion = (n: number) => ({
  post: post(n),
  reason: 'upvoted',
  upvoted: true,
  bookmarked: false,
  read: true,
});
const author = { id: 'u1', name: 'A', username: 'a', image: '', permalink: '' };

const mockData = (
  current: Picks | null,
  suggestions: unknown[],
  fromPicksId?: string,
) => {
  mockGraphQL({
    request: { query: MY_CURRENT_PICKS_QUERY },
    result: { data: { myCurrentPicks: current } },
  });
  mockGraphQL({
    request: {
      query: PICKS_SUGGESTIONS_QUERY,
      ...(fromPicksId ? { variables: { fromPicksId } } : {}),
    },
    result: { data: { picksSuggestions: suggestions } },
  });
};

const mockRouterQuery = (query: Record<string, string>) =>
  jest.mocked(useRouter).mockImplementation(
    () =>
      ({
        pathname: '/picks/new',
        query,
        replace,
        push: jest.fn(),
        isReady: true,
      }) as unknown as NextRouter,
  );

const renderPage = (enabled = true, user: unknown = loggedUser) => {
  const gb = createReadyGrowthBook();
  gb.setFeatures({ weekly_picks_v2: { defaultValue: enabled } });
  return render(
    <TestBootProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
      auth={{ user: user as typeof loggedUser }}
      log={{ logEvent }}
      gb={gb}
    >
      <NewPicksPage />
    </TestBootProvider>,
  );
};

const title = (text: string) =>
  screen
    .getAllByText(text)
    .find((el) => el.classList.contains('line-clamp-2')) as HTMLElement;

beforeEach(async () => {
  nock.cleanAll();
  jest.clearAllMocks();
  // The home card enrolls readers; the flag is read here only after it has
  await set(PersistentContextKeys.WeeklyPicksEnrolled, [loggedUser.id]);
  jest.mocked(useRouter).mockImplementation(
    () =>
      ({
        pathname: '/picks/new',
        query: { origin: 'bookmarks' },
        replace,
        push: jest.fn(),
        isReady: true,
      }) as unknown as NextRouter,
  );
});

it('should redirect a logged-in user to the feed when the flag is off', async () => {
  renderPage(false);
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  expect(screen.queryByText('Weekly picks')).not.toBeInTheDocument();
});

it('should redirect a reader the home card has not enrolled', async () => {
  await del(PersistentContextKeys.WeeklyPicksEnrolled);
  renderPage(true);
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  expect(screen.queryByText('Weekly picks')).not.toBeInTheDocument();
});

it('should open for a reader the Friday nudge enrolled and enroll the device', async () => {
  await del(PersistentContextKeys.WeeklyPicksEnrolled);
  mockRouterQuery({ origin: 'notification' });
  mockData(null, [suggestion(1)]);
  renderPage(true);

  expect(await screen.findByText('Weekly picks')).toBeInTheDocument();
  expect(replace).not.toHaveBeenCalled();
  await waitFor(async () =>
    expect(await get(PersistentContextKeys.WeeklyPicksEnrolled)).toEqual([
      loggedUser.id,
    ]),
  );
});

it('should redirect a reader from the nudge who is in control', async () => {
  await del(PersistentContextKeys.WeeklyPicksEnrolled);
  mockRouterQuery({ origin: 'notification' });
  renderPage(false);
  await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
});

it('should send a logged-out visitor to auth, not the feed, when the flag is off', async () => {
  renderPage(false, null);
  await waitFor(() => expect(replace).toHaveBeenCalled());
  expect(replace).not.toHaveBeenCalledWith('/');
  expect(replace.mock.calls[0][0]).toContain('onboarding');
});

it('should open for a viewer outside the rollout who came from a picks page', async () => {
  mockRouterQuery({ origin: 'picks_page', from: 'picks-9', add: 'p2' });
  mockData(
    null,
    [
      suggestion(1),
      { ...suggestion(2), reason: 'from_picks', upvoted: false, read: false },
    ],
    'picks-9',
  );
  renderPage(false);
  await waitForNock();
  await waitFor(() => expect(title('Post 2')).toBeTruthy());

  expect(replace).not.toHaveBeenCalled();
  expect(await screen.findByText('1 of 5 selected')).toBeInTheDocument();
  expect(screen.getByText('from the picks you opened')).toBeInTheDocument();
  expect(screen.getByRole('textbox')).toHaveFocus();
  await waitFor(() =>
    expect(logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        event_name: LogEvent.StartPicks,
        extra: JSON.stringify({ origin: Origin.PicksPage, is_edit: false }),
      }),
    ),
  );
});

it('should open for a user with picks this week when the flag is off', async () => {
  const current = {
    id: 'picks-1',
    weekStart: '2026-11-02',
    author,
    items: [{ position: 0, note: null, post: post(2) }],
  } as Picks;
  mockData(current, [suggestion(1), suggestion(2)]);
  renderPage(false);
  await waitForNock();
  await waitFor(() => expect(title('Post 2')).toBeTruthy());

  expect(replace).not.toHaveBeenCalled();
  expect(screen.getByText("Edit this week's picks")).toBeInTheDocument();
});

it('should render suggestions and log the start with the origin', async () => {
  mockData(null, [suggestion(1), suggestion(2)]);
  renderPage();
  await waitForNock();
  await waitFor(() => expect(title('Post 1')).toBeTruthy());
  expect(screen.getByText('Weekly picks')).toBeInTheDocument();
  expect(screen.queryByText('View your page')).not.toBeInTheDocument();
  await waitFor(() =>
    expect(logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        event_name: LogEvent.StartPicks,
        extra: JSON.stringify({ origin: Origin.Bookmarks, is_edit: false }),
      }),
    ),
  );
});

it('should prefill the selection and keep picks missing from the suggestions', async () => {
  const current = {
    id: 'picks-1',
    weekStart: '2026-11-02',
    author,
    items: [
      { position: 0, note: 'old note', post: post(9) },
      { position: 1, note: null, post: post(2) },
    ],
  } as Picks;
  mockData(current, [suggestion(1), suggestion(2)]);
  renderPage();
  await waitForNock();
  await waitFor(() => expect(title('Post 9')).toBeTruthy());
  expect(screen.getByText('2 of 5 selected')).toBeInTheDocument();
  expect(screen.getByDisplayValue('old note')).toBeInTheDocument();
  expect(screen.getByText("Edit this week's picks")).toBeInTheDocument();
  expect(screen.getByText('View your page').closest('a')).toHaveAttribute(
    'href',
    '/picks/picks-1',
  );
});

it('should show the empty state', async () => {
  mockData(null, []);
  renderPage();
  await waitForNock();
  expect(
    await screen.findByText('Nothing to pick yet this week'),
  ).toBeInTheDocument();
  expect(screen.getByText('Back to feed').closest('a')).toHaveAttribute(
    'href',
    '/',
  );
});

it('should publish and open the share sheet', async () => {
  const published = {
    id: 'picks-1',
    weekStart: '2026-11-02',
    author,
    items: [],
  } as Picks;
  mockData(null, [suggestion(1), suggestion(2)]);
  renderPage();
  await waitForNock();
  await waitFor(() => expect(title('Post 2')).toBeTruthy());
  fireEvent.click(title('Post 2'));
  fireEvent.click(title('Post 1'));
  mockGraphQL({
    request: {
      query: UPSERT_PICKS_MUTATION,
      variables: {
        items: [
          { postId: 'p2', note: null },
          { postId: 'p1', note: null },
        ],
      },
    },
    result: { data: { upsertPicks: { id: 'picks-1', url: 'https://x/1' } } },
  });
  mockGraphQL({
    request: { query: PICKS_QUERY, variables: { id: 'picks-1' } },
    result: { data: { picks: published } },
  });
  fireEvent.click(screen.getAllByText('Done, share my picks')[0]);
  await waitFor(() =>
    expect(mockOpenShareSheet).toHaveBeenCalledWith(
      published,
      Origin.Bookmarks,
    ),
  );
  await waitForNock();
});

it('should show a retry state instead of the empty state when suggestions fail', async () => {
  mockGraphQL({
    request: { query: MY_CURRENT_PICKS_QUERY },
    result: { data: { myCurrentPicks: null } },
  });
  nock('http://localhost:3000')
    .post('/graphql', { query: PICKS_SUGGESTIONS_QUERY })
    .reply(500, { errors: [{ message: 'boom' }] });
  renderPage();
  expect(
    await screen.findByText('Could not load your picks'),
  ).toBeInTheDocument();
  expect(
    screen.queryByText('Nothing to pick yet this week'),
  ).not.toBeInTheDocument();
  mockGraphQL({
    request: { query: PICKS_SUGGESTIONS_QUERY },
    result: { data: { picksSuggestions: [suggestion(1)] } },
  });
  fireEvent.click(screen.getByText('Retry'));
  await waitFor(() => expect(title('Post 1')).toBeTruthy());
});

it('should not offer publishing when the current picks failed to load', async () => {
  nock('http://localhost:3000')
    .post('/graphql', { query: MY_CURRENT_PICKS_QUERY })
    .reply(500, { errors: [{ message: 'boom' }] });
  mockGraphQL({
    request: { query: PICKS_SUGGESTIONS_QUERY },
    result: { data: { picksSuggestions: [suggestion(1)] } },
  });
  renderPage();
  expect(
    await screen.findByText('Could not load your picks'),
  ).toBeInTheDocument();
  expect(screen.queryByText('Done, share my picks')).not.toBeInTheDocument();
  expect(screen.queryByText('Post 1')).not.toBeInTheDocument();
});

it('should fall back to the picks page when reading the saved picks fails', async () => {
  const push = jest.fn();
  jest.mocked(useRouter).mockImplementation(
    () =>
      ({
        pathname: '/picks/new',
        query: {},
        replace,
        push,
        isReady: true,
      }) as unknown as NextRouter,
  );
  mockData(null, [suggestion(1)]);
  renderPage();
  await waitForNock();
  await waitFor(() => expect(title('Post 1')).toBeTruthy());
  fireEvent.click(title('Post 1'));
  mockGraphQL({
    request: {
      query: UPSERT_PICKS_MUTATION,
      variables: { items: [{ postId: 'p1', note: null }] },
    },
    result: { data: { upsertPicks: { id: 'picks-9', url: 'https://x/9' } } },
  });
  nock('http://localhost:3000')
    .post('/graphql', (body) => body.query === PICKS_QUERY)
    .reply(500, { errors: [{ message: 'boom' }] });
  fireEvent.click(screen.getAllByText('Done, share my picks')[0]);
  await waitFor(() => expect(push).toHaveBeenCalledWith('/picks/picks-9'));
  expect(mockOpenShareSheet).not.toHaveBeenCalled();
});

it('should hide the floating feedback widget that covers the bottom bar', () => {
  expect(NewPicksPage.layoutProps).toMatchObject({ hideFeedbackWidget: true });
});
