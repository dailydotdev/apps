import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query';
import { LfgReachOutDetail } from './LfgReachOutDetail';
import {
  lfgInboxQueryOptions,
  lfgWaitingCountQueryOptions,
} from '../../queries';
import {
  declineLfgReachOut,
  getLfgReachOut,
  getLfgReachOutInbox,
  getLfgReachOutWaitingCount,
  reportLfgReachOut,
  restoreLfgReachOut,
} from '../../graphql';
import type { LfgReachOut } from '../../types';
import { LfgKind, LfgReachOutStatus } from '../../types';

jest.mock('next/router', () => ({
  useRouter: () => ({ replace: jest.fn() }),
}));
jest.mock('../../../../contexts/AuthContext', () => ({
  useAuthContext: () => ({ user: { id: 'me' } }),
}));
const mockDisplayToast = jest.fn();
jest.mock('../../../../hooks/useToastNotification', () => ({
  useToastNotification: () => ({ displayToast: mockDisplayToast }),
}));
const mockOpenModal = jest.fn();
jest.mock('../../../../hooks/useLazyModal', () => ({
  useLazyModal: () => ({ openModal: mockOpenModal, closeModal: jest.fn() }),
}));
jest.mock('../../../../hooks/log/useLogEventOnce', () => jest.fn());
jest.mock('../../../../components/shell/ShellPageContext', () => ({
  ShellPage: () => null,
}));
jest.mock('../LfgContextCard', () => ({ LfgContextCard: () => null }));
jest.mock('../LfgReceipts', () => ({ LfgReceipts: () => null }));
jest.mock('../../graphql', () => ({
  ...jest.requireActual('../../graphql'),
  declineLfgReachOut: jest.fn(),
  getLfgReachOut: jest.fn(),
  getLfgReachOutInbox: jest.fn(),
  getLfgReachOutWaitingCount: jest.fn(),
  reportLfgReachOut: jest.fn(),
  restoreLfgReachOut: jest.fn(),
}));

const user = { id: 'me' };
const reachOut = (
  id: string,
  senderId: string,
  createdAt: string,
): LfgReachOut => ({
  id,
  utcOffset: 0,
  pitch: `${id} pitch`,
  status: LfgReachOutStatus.Pending,
  filtered: false,
  createdAt,
  answers: [],
  post: { id: 'post', title: 'Teammate wanted', kind: LfgKind.Build, asks: [] },
  sender: {
    id: senderId,
    name: senderId,
    username: senderId,
    image: '',
    permalink: '',
    reputation: 10,
    createdAt: '2024-01-01T00:00:00Z',
  },
});
const newest = reachOut('newest', 'ada', '2026-10-03T10:00:00Z');
const middle = reachOut('middle', 'grace', '2026-10-02T10:00:00Z');
const oldest = reachOut('oldest', 'ada', '2026-10-01T10:00:00Z');

const Waiting = () => {
  const { data: count } = useQuery(lfgWaitingCountQueryOptions(user));
  const { data: inbox } = useQuery(lfgInboxQueryOptions(user, false));

  return <p>{`${count}: ${inbox?.map(({ id }) => id).join(', ')}`}</p>;
};

const renderDetail = async (opened: LfgReachOut) => {
  jest.mocked(getLfgReachOut).mockResolvedValue(opened);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LfgReachOutDetail reachOutId={opened.id} />
      <Waiting />
    </QueryClientProvider>,
  );
  await screen.findByText('3: newest, middle, oldest');
  await screen.findByRole('button', { name: 'Decline' });
};

// The API answers from a replica that hasn't caught up with the answer.
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(declineLfgReachOut).mockResolvedValue(undefined);
  jest.mocked(restoreLfgReachOut).mockResolvedValue(undefined);
  jest.mocked(reportLfgReachOut).mockResolvedValue(undefined);
  jest.mocked(getLfgReachOutWaitingCount).mockResolvedValue(3);
  jest
    .mocked(getLfgReachOutInbox)
    .mockImplementation(async (filtered) =>
      filtered ? [] : [newest, middle, oldest],
    );
});

describe('LfgReachOutDetail', () => {
  it('drops a declined reach-out and puts it back in place on undo', async () => {
    await renderDetail(middle);

    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(await screen.findByText('2: newest, oldest')).toBeInTheDocument();

    const [, { action }] = mockDisplayToast.mock.calls[0];
    act(() => action.onClick());
    expect(
      await screen.findByText('3: newest, middle, oldest'),
    ).toBeInTheDocument();
  });

  it('drops everything the sender has waiting when reported', async () => {
    await renderDetail(newest);

    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    const [{ props }] = mockOpenModal.mock.calls[0];
    act(() => props.onReport({ preventDefault: jest.fn() }, 'SPAM'));

    expect(await screen.findByText('1: middle')).toBeInTheDocument();
  });
});
