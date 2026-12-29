import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TagSelection } from './TagSelection';
import { gqlClient } from '../../graphql/common';
import useTagAndSource from '../../hooks/useTagAndSource';

jest.mock('../../hooks/useFeedSettings', () => ({
  __esModule: true,
  default: () => ({ feedSettings: { includeTags: [] } }),
}));
jest.mock('../../hooks/useTagAndSource');

const mockDisplayToast = jest.fn();
jest.mock('../../hooks/useToastNotification', () => ({
  useToastNotification: () => ({ displayToast: mockDisplayToast }),
}));

const onFollowTags = jest.fn();

const renderSelection = (searchQuery?: string) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <TagSelection searchQuery={searchQuery} searchTags={[]} />
    </QueryClientProvider>,
  );

describe('TagSelection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useTagAndSource).mockReturnValue({
      onFollowTags,
      onUnfollowTags: jest.fn(),
    } as unknown as ReturnType<typeof useTagAndSource>);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('offers a retry when the tags fail to load', async () => {
    const request = jest
      .spyOn(gqlClient, 'request')
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ onboardingTags: { tags: [{ name: 'react' }] } });
    renderSelection();

    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));

    expect(
      await screen.findByRole('button', { name: 'react' }),
    ).toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('tells a search with no results apart from a load failure', async () => {
    jest
      .spyOn(gqlClient, 'request')
      .mockResolvedValue({ onboardingTags: { tags: [] } });
    renderSelection('zig');

    expect(await screen.findByText('No tags match "zig"')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Retry' }),
    ).not.toBeInTheDocument();
  });

  it('says so when a tag cannot be followed', async () => {
    jest
      .spyOn(gqlClient, 'request')
      .mockImplementation(async (_, variables) =>
        (variables as { tags?: string[] })?.tags
          ? { recommendedTags: { tags: [] } }
          : { onboardingTags: { tags: [{ name: 'react' }] } },
      );
    onFollowTags.mockRejectedValue(new Error('offline'));
    renderSelection();

    fireEvent.click(await screen.findByRole('button', { name: 'react' }));

    await waitFor(() =>
      expect(mockDisplayToast).toHaveBeenCalledWith(
        "Couldn't add react. Try again.",
      ),
    );
  });
});
