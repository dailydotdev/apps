import type { DmConversation, DmEvent } from './types';

// A row whose last message isn't known has no time and goes last.
export const byNewestMessage = (a: DmConversation, b: DmConversation): number =>
  b.lastMessage.createdAt.localeCompare(a.lastMessage.createdAt);

// A refetch keeps what a row already showed until its last message loads.
export const keepKnownMessages = (
  conversations: DmConversation[],
  cached: DmConversation[] = [],
): DmConversation[] => {
  const known = new Map(cached.map((row) => [row.peer.id, row.lastMessage]));

  return conversations
    .map((conversation) => {
      const lastMessage = known.get(conversation.peer.id);

      // A support chat's place comes from the API; only its text is loading.
      if (conversation.peer.group) {
        return conversation.isPreviewLoading && lastMessage?.body
          ? {
              ...conversation,
              lastMessage: {
                ...lastMessage,
                createdAt: conversation.lastMessage.createdAt,
              },
            }
          : conversation;
      }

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
