import type { UserPersistentContextType } from '../usePersistentContext';
import usePersistentContext from '../usePersistentContext';

const DEFAULT_ALGORITHM_KEY = 'feed:algorithm';
export const DEFAULT_ALGORITHM_INDEX = 0;

/** The reader's For You order, an index into `algorithms`, kept on the device. */
export const useFeedAlgorithm = (): UserPersistentContextType<number> =>
  usePersistentContext(
    DEFAULT_ALGORITHM_KEY,
    DEFAULT_ALGORITHM_INDEX,
    [0, 1],
    DEFAULT_ALGORITHM_INDEX,
  );
