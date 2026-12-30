import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { MessageRequestResponse } from './MessageRequestResponse';
import {
  dmConversationQueryOptions,
  dmRequestCountQueryOptions,
  dmRequestsQueryOptions,
} from '../queries';
import type { DirectMessageConversation } from '../graphql';
import {
  declineDirectMessageRequest,
  DirectMessageAccess,
  getDirectMessageConversation,
  getDirectMessageRequestCount,
  getDirectMessageRequests,
} from '../graphql';

const mockReplace = jest.fn();
jest.mock('next/router', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));
jest.mock('../../../contexts/AuthContext', () => ({
  useAuthContext: () => ({ user: { id: 'me' } }),
}));
jest.mock('../graphql', () => ({
  ...jest.requireActual('../graphql'),
  declineDirectMessageRequest: jest.fn(),
  getDirectMessageConversation: jest.fn(),
  getDirectMessageRequestCount: jest.fn(),
  getDirectMessageRequests: jest.fn(),
}));

const user = { id: 'me' };
const request = (peerId: string): DirectMessageConversation => ({
  id: `request-${peerId}`,
  jid: null,
  peerJid: null,
  requestMessage: 'Hi there',
  createdByViewer: false,
  isRequest: true,
  unreadCount: 0,
  createdAt: '2026-10-06T10:00:00Z',
  peer: {
    id: peerId,
    name: peerId,
    username: peerId,
    image: '',
    permalink: '',
  },
});

const RequestCount = () => {
  const { data } = useQuery(dmRequestCountQueryOptions(user));

  return <p>{`${data} waiting`}</p>;
};

const Requests = () => {
  const { data } = useQuery(dmRequestsQueryOptions(user));

  return <p>{`Listed: ${data?.map(({ peer }) => peer.id).join(', ')}`}</p>;
};

const renderResponse = async ({ isListOpen }: { isListOpen: boolean }) => {
  const client = new QueryClient();
  await client.prefetchQuery(dmConversationQueryOptions(user, 'ada'));
  const view = (withList: boolean) => (
    <QueryClientProvider client={client}>
      <MessageRequestResponse
        peer={{
          ...request('ada').peer,
          access: DirectMessageAccess.Open,
        }}
      />
      <RequestCount />
      {withList && <Requests />}
    </QueryClientProvider>
  );
  const { rerender } = render(view(isListOpen));
  await screen.findByText('2 waiting');

  return { openList: () => rerender(view(true)) };
};

const decline = async (times: number) => {
  fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
  await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(times));
};

// The API answers from a replica that hasn't caught up with the decline.
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(declineDirectMessageRequest).mockResolvedValue(undefined);
  jest.mocked(getDirectMessageConversation).mockResolvedValue(request('ada'));
  jest.mocked(getDirectMessageRequestCount).mockResolvedValue(2);
  jest
    .mocked(getDirectMessageRequests)
    .mockResolvedValue([request('ada'), request('grace')]);
});

describe('MessageRequestResponse', () => {
  it('drops a declined request from the count and the list once', async () => {
    await renderResponse({ isListOpen: true });
    await screen.findByText('Listed: ada, grace');

    await decline(1);
    expect(await screen.findByText('1 waiting')).toBeInTheDocument();
    expect(screen.getByText('Listed: grace')).toBeInTheDocument();

    await decline(2);
    expect(screen.getByText('1 waiting')).toBeInTheDocument();
  });

  it('keeps a declined request out of a list opened afterwards', async () => {
    const { openList } = await renderResponse({ isListOpen: false });

    await decline(1);
    openList();

    expect(await screen.findByText('Listed: grace')).toBeInTheDocument();
  });
});
