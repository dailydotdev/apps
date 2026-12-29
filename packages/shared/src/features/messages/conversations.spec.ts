import { applyPreview, keepKnownMessages } from './conversations';
import type { DmConversation, DmMessage } from './types';
import { DmMessageStatus } from './types';
import { DirectMessageAccess } from './graphql';

const message = (peerId: string, createdAt: string): DmMessage => ({
  id: `${peerId}-${createdAt}`,
  peerId,
  senderId: peerId,
  body: createdAt && 'hi',
  createdAt,
  status: DmMessageStatus.Sent,
});

const row = (id: string, createdAt: string): DmConversation => ({
  peer: {
    id,
    name: id,
    username: id,
    image: '',
    permalink: '',
    access: DirectMessageAccess.Open,
  },
  lastMessage: message(id, createdAt),
  unreadCount: 0,
  ...(!createdAt && { isPreviewLoading: true }),
});

const ids = (rows: DmConversation[]) => rows.map(({ peer }) => peer.id);
const early = '2026-12-01T10:00:00Z';
const middle = '2026-12-02T10:00:00Z';
const late = '2026-12-03T10:00:00Z';

describe('applyPreview', () => {
  it('moves a filled row to its place by time', () => {
    const rows = applyPreview([row('a', late), row('b', early), row('c', '')], {
      type: 'conversationPreview',
      peerId: 'c',
      message: message('c', middle),
    });

    expect(ids(rows)).toEqual(['a', 'c', 'b']);
    expect(rows[1].isPreviewLoading).toBe(false);
  });

  it('keeps a newer message that arrived while the preview loaded', () => {
    const [conversation] = applyPreview([row('a', late)], {
      type: 'conversationPreview',
      peerId: 'a',
      message: message('a', early),
    });

    expect(conversation.lastMessage.createdAt).toBe(late);
  });

  it('keeps a row that failed to load and drops an empty conversation', () => {
    const rows = [row('a', ''), row('b', '')];
    const event = { type: 'conversationPreview', message: null } as const;
    const updated = applyPreview(
      applyPreview(rows, { ...event, peerId: 'a' }),
      { ...event, peerId: 'b', isEmpty: true },
    );

    expect(ids(updated)).toEqual(['a']);
    expect(updated[0].isPreviewLoading).toBe(false);
  });
});

describe('keepKnownMessages', () => {
  it('keeps the message a row already showed when its lookup is slow', () => {
    const rows = keepKnownMessages(
      [row('b', middle), row('a', ''), row('c', '')],
      [row('a', late), row('b', early)],
    );

    expect(ids(rows)).toEqual(['a', 'b', 'c']);
    expect(rows.map(({ isPreviewLoading }) => !!isPreviewLoading)).toEqual([
      false,
      false,
      true,
    ]);
    expect(rows[1].lastMessage.createdAt).toBe(middle);
  });

  it('keeps a support chat text until the new one loads', () => {
    const support = (createdAt: string, body: string): DmConversation => ({
      ...row('support', createdAt),
      peer: {
        ...row('support', createdAt).peer,
        group: { lastMessageAt: createdAt } as DmConversation['peer']['group'],
      },
      lastMessage: { ...message('support', createdAt), body },
    });
    const loading = { ...support(late, ''), isPreviewLoading: true };
    const [kept] = keepKnownMessages([loading], [support(early, 'hello')]);

    expect(kept.lastMessage).toMatchObject({ body: 'hello', createdAt: late });

    const [loaded] = applyPreview([kept], {
      type: 'conversationPreview',
      peerId: 'support',
      message: { ...message('support', middle), body: 'new' },
    });

    expect(loaded.lastMessage.body).toBe('new');
  });
});
