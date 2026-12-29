import { storageWrapper as storage } from '../../lib/storageWrapper';
import type { LfgPost } from '../lfg/types';
import type { DmConversation } from './types';

const storageKey = 'messages_screen';
const maxRows = 50;
// A row shows one line of its last message, so the rest stays off the device.
const maxBodyLength = 500;

// What the messages screen last showed, so the next visit opens on it and
// updates in place.
type SavedScreen = {
  inbox?: DmConversation[];
  // Sits above the inbox, so arriving late it would push every row down.
  lfgPromo?: { myPost: LfgPost | null; isDismissed: boolean };
};

export const getSavedScreen = (userId: string | undefined): SavedScreen => {
  try {
    const saved: (SavedScreen & { userId: string }) | null = JSON.parse(
      storage.getItem(storageKey) ?? 'null',
    );

    return userId && saved?.userId === userId ? saved : {};
  } catch {
    return {};
  }
};

const saveScreen = (userId: string, screen: SavedScreen): void => {
  try {
    storage.setItem(
      storageKey,
      JSON.stringify({ ...getSavedScreen(userId), ...screen, userId }),
    );
  } catch {
    // Storage is full or unavailable; the next visit just waits.
  }
};

export const saveInbox = (
  userId: string,
  conversations: DmConversation[],
): void =>
  saveScreen(userId, {
    inbox: conversations.slice(0, maxRows).map((conversation) => ({
      ...conversation,
      lastMessage: {
        ...conversation.lastMessage,
        body: conversation.lastMessage.body.slice(0, maxBodyLength),
      },
    })),
  });

export const saveLfgPromo = (
  userId: string,
  lfgPromo: SavedScreen['lfgPromo'],
): void => saveScreen(userId, { lfgPromo });

export const clearSavedScreen = (): void => {
  try {
    storage.removeItem(storageKey);
  } catch {
    // Storage is unavailable, so nothing was saved.
  }
};
