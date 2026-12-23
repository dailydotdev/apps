import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConversationList } from './ConversationList';
import { useAuthContext } from '../../../contexts/AuthContext';
import { getDmTransport } from '../transport';
import { saveInbox } from '../savedScreen';
import type { DmConversation, DmTransport } from '../types';
import { DmMessageStatus } from '../types';

jest.mock('../../../contexts/AuthContext', () => ({
  useAuthContext: jest.fn(),
}));
jest.mock('../transport', () => ({
  ...jest.requireActual('../transport'),
  getDmTransport: jest.fn(),
}));

const peer = {
  id: 'ada',
  name: 'Ada Lovelace',
  username: 'ada',
  image: '',
  permalink: '',
};

const inboxRow = (body: string): DmConversation => ({
  peer: { ...peer, access: 'open' } as DmConversation['peer'],
  unreadCount: 2,
  lastMessage: {
    id: 'm1',
    peerId: 'ada',
    senderId: 'ada',
    body,
    createdAt: '2026-10-12T09:00:00Z',
    status: DmMessageStatus.Sent,
  },
});

const renderList = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ConversationList />
    </QueryClientProvider>,
  );

let resolveInbox: (conversations: DmConversation[]) => void;
let rejectInbox: (error: Error) => void;

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  jest.mocked(useAuthContext).mockReturnValue({
    user: { id: 'me' },
  } as unknown as ReturnType<typeof useAuthContext>);
  jest.mocked(getDmTransport).mockReturnValue({
    listConversations: () =>
      new Promise<DmConversation[]>((resolve, reject) => {
        resolveInbox = resolve;
        rejectInbox = reject;
      }),
  } as unknown as DmTransport);
});

describe('ConversationList', () => {
  it('opens with the last visit and updates it in place', async () => {
    const { unmount } = renderList();
    await waitFor(() => expect(resolveInbox).toBeDefined());
    resolveInbox([inboxRow('See you at the meetup')]);
    await screen.findByText('See you at the meetup');
    unmount();

    renderList();
    expect(screen.getByText('See you at the meetup')).toBeInTheDocument();
    expect(screen.getByLabelText('2 unread')).toBeInTheDocument();

    await act(async () => resolveInbox([inboxRow('Running late')]));
    expect(await screen.findByText('Running late')).toBeInTheDocument();
  });

  it('keeps the last visit when the refresh fails', async () => {
    saveInbox('me', [inboxRow('See you at the meetup')]);
    renderList();

    await act(async () => rejectInbox(new Error('offline')));

    expect(screen.getByText('See you at the meetup')).toBeInTheDocument();
  });

  it("never shows another account's inbox", () => {
    saveInbox('someone-else', [inboxRow('See you at the meetup')]);
    renderList();

    expect(screen.queryByText('See you at the meetup')).not.toBeInTheDocument();
  });

  it('keeps a conversation whose last message failed to load', async () => {
    renderList();
    await waitFor(() => expect(resolveInbox).toBeDefined());

    resolveInbox([
      {
        peer: { ...peer, access: 'open' } as DmConversation['peer'],
        unreadCount: 0,
        lastMessage: {
          id: 'unloaded-ada',
          peerId: 'ada',
          senderId: '',
          body: '',
          createdAt: '',
          status: DmMessageStatus.Sent,
        },
      },
    ]);

    expect(await screen.findByText('Open to see messages')).toBeInTheDocument();
    expect(screen.queryByRole('time')).not.toBeInTheDocument();
  });
});
