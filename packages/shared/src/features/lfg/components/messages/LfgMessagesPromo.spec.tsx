import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LfgMessagesPromo } from './LfgMessagesPromo';
import { useAuthContext } from '../../../../contexts/AuthContext';
import { useActions } from '../../../../hooks/useActions';
import { ActionType } from '../../../../graphql/actions';
import { useLfgEnabled } from '../../hooks/useLfgEnabled';
import { getMyLfgPost } from '../../graphql';
import type { LfgPost } from '../../types';

jest.mock('../../../../contexts/AuthContext', () => ({
  useAuthContext: jest.fn(),
}));
jest.mock('../../../../hooks/useActions', () => ({
  useActions: jest.fn(),
}));
jest.mock('../../hooks/useLfgEnabled', () => ({
  useLfgEnabled: jest.fn(),
}));
jest.mock('../../graphql', () => ({
  ...jest.requireActual('../../graphql'),
  getMyLfgPost: jest.fn(),
}));

const completeAction = jest.fn();

const renderPromo = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <LfgMessagesPromo />
    </QueryClientProvider>,
  );

const mockActions = (completed: ActionType[] = []) =>
  jest.mocked(useActions).mockReturnValue({
    checkHasCompleted: (type: ActionType) => completed.includes(type),
    completeAction,
    isActionsFetched: true,
  } as unknown as ReturnType<typeof useActions>);

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  jest.mocked(useAuthContext).mockReturnValue({
    user: { id: 'me' },
  } as ReturnType<typeof useAuthContext>);
  jest.mocked(useLfgEnabled).mockReturnValue({
    isEnabled: true,
    isGatedOut: false,
  });
  jest.mocked(getMyLfgPost).mockResolvedValue(null);
  mockActions();
});

describe('LfgMessagesPromo', () => {
  it('invites someone without a post to write one or browse the board', async () => {
    renderPromo();

    expect(
      await screen.findByRole('link', { name: 'New post' }),
    ).toHaveAttribute('href', expect.stringMatching(/\/lfg\/new$/));
    expect(screen.getByRole('link', { name: 'Browse board' })).toHaveAttribute(
      'href',
      expect.stringMatching(/\/lfg$/),
    );
  });

  it('shows an open post with its responses one tap away', async () => {
    jest.mocked(getMyLfgPost).mockResolvedValue({
      id: 'post-1',
      title: 'Pair on a Rust CLI',
      pendingCount: 3,
      expiresAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
    } as LfgPost);
    mockActions([ActionType.DismissLfgMessagesPromo]);

    renderPromo();

    expect(
      await screen.findByRole('link', { name: 'Review 3' }),
    ).toHaveAttribute(
      'href',
      expect.stringMatching(/\/messages\?tab=requests$/),
    );
    expect(
      screen.queryByRole('button', { name: 'Dismiss Looking for group' }),
    ).not.toBeInTheDocument();
  });

  it('records a dismissal so it stays gone', async () => {
    renderPromo();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Dismiss Looking for group' }),
    );

    expect(completeAction).toHaveBeenCalledWith(
      ActionType.DismissLfgMessagesPromo,
    );
  });

  it('stays hidden once dismissed', async () => {
    mockActions([ActionType.DismissLfgMessagesPromo]);

    renderPromo();

    await waitFor(() => expect(getMyLfgPost).toHaveBeenCalled());
    expect(screen.queryByText('Looking for group')).not.toBeInTheDocument();
  });

  it('opens with the card from the last visit, before anything loads', async () => {
    const { unmount } = renderPromo();
    await screen.findByRole('link', { name: 'New post' });
    unmount();

    jest.mocked(getMyLfgPost).mockReturnValue(new Promise(() => undefined));
    jest.mocked(useActions).mockReturnValue({
      checkHasCompleted: () => false,
      completeAction,
      isActionsFetched: false,
    } as unknown as ReturnType<typeof useActions>);
    renderPromo();

    expect(screen.getByRole('link', { name: 'New post' })).toBeInTheDocument();
  });
});
