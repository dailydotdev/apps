import { storageWrapper as storage } from '../../lib/storageWrapper';
import type { DmConversation } from './types';

const storageKey = 'dm_inbox';
const maxRows = 50;
// A row shows one line of its last message, so the rest stays off the device.
const maxBodyLength = 500;

type SavedInbox = { userId: string; conversations: DmConversation[] };

export const saveInbox = (
  userId: string,
  conversations: DmConversation[],
): void => {
  const inbox: SavedInbox = {
    userId,
    conversations: conversations.slice(0, maxRows).map((conversation) => ({
      ...conversation,
      lastMessage: {
        ...conversation.lastMessage,
        body: conversation.lastMessage.body.slice(0, maxBodyLength),
      },
    })),
  };

  try {
    storage.setItem(storageKey, JSON.stringify(inbox));
  } catch {
    // Storage is full or unavailable; the next visit just waits for the inbox.
  }
};

export const getSavedInbox = (
  userId: string | undefined,
): DmConversation[] | undefined => {
  try {
    const inbox: SavedInbox | null = JSON.parse(
      storage.getItem(storageKey) ?? 'null',
    );

    return userId && inbox?.userId === userId && inbox.conversations.length
      ? inbox.conversations
      : undefined;
  } catch {
    return undefined;
  }
};

export const clearSavedInbox = (): void => {
  try {
    storage.removeItem(storageKey);
  } catch {
    // Storage is unavailable, so nothing was saved.
  }
};
