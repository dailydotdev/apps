import type { DmConversation, DmEvent } from './types';

// A row whose last message isn't known has no time and goes last.
export const byNewestMessage = (a: DmConversation, b: DmConversation): number =>
  b.lastMessage.createdAt.localeCompare(a.lastMessage.createdAt);

// A refetch with a slow lookup keeps the message the row already showed.
export const keepKnownMessages = (
  conversations: DmConversation[],
  cached: DmConversation[] = [],
): DmConversation[] => {
  if (!conversations.some(({ lastMessage }) => !lastMessage.createdAt)) {
    return conversations;
  }

  const known = new Map(cached.map((row) => [row.peer.id, row.lastMessage]));

  return conversations
    .map((conversation) => {
      const lastMessage = known.get(conversation.peer.id);

      return !conversation.lastMessage.createdAt && lastMessage?.createdAt
        ? { ...conversation, lastMessage, isPreviewLoading: false }
        : conversation;
    })
    .sort(byNewestMessage);
};

export const applyPreview = (
  conversations: DmConversation[],
  {
    peerId,
    message,
    isEmpty,
  }: Extract<DmEvent, { type: 'conversationPreview' }>,
): DmConversation[] => {
  const row = conversations.find(({ peer }) => peer.id === peerId);
  if (!row) {
    return conversations;
  }

  if (isEmpty) {
    return row.lastMessage.createdAt
      ? conversations
      : conversations.filter((conversation) => conversation !== row);
  }

  // A message that arrived live while the preview loaded is the newer one.
  const isStale =
    !row.isPreviewLoading &&
    !!message &&
    message.createdAt < row.lastMessage.createdAt;
  const updated = conversations.map((conversation) =>
    conversation === row
      ? {
          ...row,
          lastMessage: (!isStale && message) || row.lastMessage,
          isPreviewLoading: false,
        }
      : conversation,
  );

  // A support chat's row already has its place from the API.
  return row.peer.group ? updated : updated.sort(byNewestMessage);
};
