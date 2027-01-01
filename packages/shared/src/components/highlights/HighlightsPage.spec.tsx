import React from 'react';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { TestBootProvider } from '../../../__tests__/helpers/boot';
import type { HighlightsPageData } from '../../graphql/highlights';
import { HIGHLIGHTS_PAGE_QUERY_KEY } from '../../graphql/highlights';
import type { SettingsFlags } from '../../graphql/settings';
import type { SettingsContextData } from '../../contexts/SettingsContext';
import { canPlayFilm } from '../../features/film/canPlayFilm';
import { useLaptopLayout } from '../../hooks/layout/useLaptopLayout';
import { HighlightsPage } from './HighlightsPage';

jest.mock('next/router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('../../hooks/layout/useLaptopLayout', () => ({
  useLaptopLayout: jest.fn(),
}));

jest.mock('./HighlightsFilm', () => ({
  HighlightsFilm: ({ onFail }: { onFail: () => void }) => (
    <button type="button" onClick={onFail}>
      The film
    </button>
  ),
}));

jest.mock('../../features/film/canPlayFilm', () => ({
  canPlayFilm: jest.fn(() => false),
}));

const mockUseLaptopLayout = useLaptopLayout as jest.Mock;

const pageData: HighlightsPageData = {
  majorHeadlines: {
    pageInfo: { endCursor: '', hasNextPage: false },
    edges: [
      {
        node: {
          id: 'highlight-1',
          channel: 'security',
          headline: 'The first highlight',
          highlightedAt: '2026-04-05T09:00:00.000Z',
          post: {
            id: 'post-1',
            type: 'article',
            commentsPermalink: '/posts/post-1',
          },
        },
      },
    ],
  } as HighlightsPageData['majorHeadlines'],
  channelConfigurations: [
    { channel: 'security', displayName: 'Security', color: 'red' },
  ],
};

const renderComponent = (
  pathname = '/highlights',
  {
    settings,
    logEvent = jest.fn(),
  }: {
    settings?: Partial<SettingsContextData>;
    logEvent?: jest.Mock;
  } = {},
) => {
  jest.mocked(useRouter).mockReturnValue({
    pathname,
    asPath: pathname,
    query: {},
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn().mockResolvedValue(undefined),
  } as unknown as NextRouter);

  const client = new QueryClient();
  client.setQueryData(HIGHLIGHTS_PAGE_QUERY_KEY, pageData);

  return render(
    <TestBootProvider client={client} settings={settings} log={{ logEvent }}>
      <HighlightsPage />
    </TestBootProvider>,
  );
};

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: jest.fn(),
  });
});

describe('HighlightsPage', () => {
  it('should render the gradient title and no page-header strip on tablet', () => {
    mockUseLaptopLayout.mockReturnValue(false);
    renderComponent();

    expect(
      screen.queryByRole('navigation', { name: 'Highlights channels' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Happening Now' }),
    ).toHaveClass('feed-highlights-title-gradient');
  });

  it('should move the channel tabs into the page-header strip on laptop', () => {
    mockUseLaptopLayout.mockReturnValue(true);
    renderComponent();

    const nav = screen.getByRole('navigation', { name: 'Highlights channels' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByLabelText('Show Headlines highlights')).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByLabelText('Show Security highlights')).toHaveAttribute(
      'href',
      '/highlights/security',
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Happening Now' }),
    ).toHaveClass('sr-only');
    expect(screen.getByText('The first highlight')).toBeInTheDocument();
  });

  it('should show the list when the film fails', async () => {
    mockUseLaptopLayout.mockReturnValue(true);
    jest.mocked(canPlayFilm).mockReturnValue(true);
    renderComponent();

    const film = await screen.findByRole('button', { name: 'The film' });
    expect(screen.queryByText('The first highlight')).not.toBeInTheDocument();
    fireEvent.click(film);

    expect(screen.getByText('The first highlight')).toBeInTheDocument();
  });

  it('should go to the list and remember it', async () => {
    mockUseLaptopLayout.mockReturnValue(true);
    jest.mocked(canPlayFilm).mockReturnValue(true);
    const updateFlag = jest.fn();
    const logEvent = jest.fn();
    renderComponent('/highlights', { settings: { updateFlag }, logEvent });

    fireEvent.click(
      await screen.findByRole('button', { name: 'Show as a list' }),
    );

    expect(updateFlag).toHaveBeenCalledWith('highlightsFilmOptOut', true);
    expect(logEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        event_name: 'set highlights view',
        target_id: 'list',
      }),
    );
  });

  it('should open as a list for somebody who chose it', async () => {
    mockUseLaptopLayout.mockReturnValue(false);
    jest.mocked(canPlayFilm).mockReturnValue(true);
    renderComponent('/highlights', {
      settings: { flags: { highlightsFilmOptOut: true } as SettingsFlags },
    });

    expect(
      await screen.findByRole('button', { name: 'Play as a film' }),
    ).toBeInTheDocument();
    expect(screen.getByText('The first highlight')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'The film' }),
    ).not.toBeInTheDocument();
  });
});
