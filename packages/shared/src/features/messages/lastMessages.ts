import type { DmMessage } from './types';

// The chat server answers a connection's requests one by one, so a message
// sent during a reload waits for every lookup before it. A reload only
// refreshes rows that already show, so it leaves room for them.
const reloadConcurrency = 4;

type Queue = { active: number; waiting: (() => void)[] };

type LastMessages = {
  get: (peerId: string, jid: string) => Promise<DmMessage | null>;
  forget: (peerId: string) => void;
  onSession: (options: { isResumed: boolean }) => void;
};

// Each conversation's last message, looked up once per session. A resumed
// session delivers what it missed, so what was known before still holds; a new
// one starts over.
export const createLastMessages = (
  load: (jid: string, peerId: string) => Promise<DmMessage | null>,
): LastMessages => {
  const known = new Map<string, DmMessage | null>();
  const loading = new Map<string, Promise<DmMessage | null>>();
  let queue: Queue = { active: 0, waiting: [] };
  let isReload = false;

  const enqueue = async (
    run: () => Promise<DmMessage | null>,
  ): Promise<DmMessage | null> => {
    const current = queue;
    if (isReload && current.active >= reloadConcurrency) {
      await new Promise<void>((resolve) => {
        current.waiting.push(resolve);
      });
    }
    if (current !== queue) {
      throw new Error('Chat session was replaced');
    }

    current.active += 1;
    try {
      return await run();
    } finally {
      current.active -= 1;
      current.waiting.shift()?.();
    }
  };

  return {
    get: (peerId, jid) => {
      if (known.has(peerId)) {
        return Promise.resolve(known.get(peerId) ?? null);
      }

      const existing = loading.get(peerId);
      if (existing) {
        return existing;
      }

      const lookup = enqueue(() => load(jid, peerId));
      loading.set(peerId, lookup);
      lookup
        .then((message) => {
          // Forgotten or replaced meanwhile: the answer may be out of date.
          if (loading.get(peerId) === lookup) {
            known.set(peerId, message);
          }
        })
        .catch(() => undefined)
        .finally(() => {
          if (loading.get(peerId) === lookup) {
            loading.delete(peerId);
          }
        });

      return lookup;
    },
    forget: (peerId) => {
      known.delete(peerId);
      loading.delete(peerId);
    },
    onSession: ({ isResumed }) => {
      // Lookups on the old socket never get their answer.
      const { waiting } = queue;
      queue = { active: 0, waiting: [] };
      loading.clear();
      waiting.forEach((resume) => resume());

      if (!isResumed) {
        isReload ||= known.size > 0;
        known.clear();
      }
    },
  };
};
