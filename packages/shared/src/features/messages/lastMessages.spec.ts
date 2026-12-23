import { createLastMessages } from './lastMessages';
import type { DmMessage } from './types';
import { DmMessageStatus } from './types';

const message = (peerId: string): DmMessage => ({
  id: peerId,
  peerId,
  senderId: peerId,
  body: 'hi',
  createdAt: '2026-12-01T10:00:00Z',
  status: DmMessageStatus.Sent,
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const peers = Array.from({ length: 10 }, (_, index) => `peer${index}`);

const setup = () => {
  const answers: (() => void)[] = [];
  const load = jest.fn(
    (_jid: string, peerId: string) =>
      new Promise<DmMessage | null>((resolve) => {
        answers.push(() => resolve(message(peerId)));
      }),
  );
  const answerAll = async () => {
    while (answers.length) {
      answers.splice(0).forEach((answer) => answer());
      // eslint-disable-next-line no-await-in-loop
      await flush();
    }
  };

  return { load, answerAll, lastMessages: createLastMessages(load) };
};

describe('createLastMessages', () => {
  it('does not cache an answer from before a newer message', async () => {
    const { load, answerAll, lastMessages } = setup();
    lastMessages.get('peer0', 'jid');
    lastMessages.forget('peer0');
    await answerAll();

    lastMessages.get('peer0', 'jid');

    expect(load).toHaveBeenCalledTimes(2);
  });

  it('looks everything up again a few at a time after a new session', async () => {
    const { load, answerAll, lastMessages } = setup();
    peers.forEach((peer) => lastMessages.get(peer, 'jid'));
    expect(load).toHaveBeenCalledTimes(10);
    await answerAll();

    lastMessages.onSession({ isResumed: false });
    const reload = Promise.all(
      peers.map((peer) => lastMessages.get(peer, 'jid')),
    );
    expect(load).toHaveBeenCalledTimes(14);
    await answerAll();

    expect(await reload).toHaveLength(10);
    expect(load).toHaveBeenCalledTimes(20);
  });

  it('does not wait on lookups the old connection never answered', async () => {
    const { load, answerAll, lastMessages } = setup();
    peers.forEach((peer) => lastMessages.get(peer, 'jid'));
    await answerAll();
    lastMessages.onSession({ isResumed: false });
    peers.forEach((peer) =>
      lastMessages.get(peer, 'jid').catch(() => undefined),
    );
    load.mockClear();

    lastMessages.onSession({ isResumed: true });
    await flush();
    expect(load).not.toHaveBeenCalled();
    lastMessages.get('peer0', 'jid');

    expect(load).toHaveBeenCalledTimes(1);
  });
});
