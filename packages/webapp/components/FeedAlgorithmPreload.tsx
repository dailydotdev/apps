import { useFeedAlgorithm } from '@dailydotdev/shared/src/hooks/feed/useFeedAlgorithm';

/**
 * The feed's request waits for this read from the device, so it starts here,
 * while the layout still holds the page for the session.
 */
export const FeedAlgorithmPreload = (): null => {
  useFeedAlgorithm();

  return null;
};
