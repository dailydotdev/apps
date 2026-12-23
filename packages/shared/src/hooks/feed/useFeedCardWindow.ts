import { useCallback, useEffect, useRef, useState } from 'react';
import { observe } from 'react-intersection-observer';
import type { Post } from '../../graphql/posts';

// Two screens each way: far enough that a card is back before it is seen.
const WINDOW_MARGIN = '200% 0px';

// Chromium's document holds on to a loaded responsive image after it is removed,
// and the image holds on to its whole card. Clearing it while the card is still
// in the document lets both go. All three attributes: with a src left the
// browser downloads it, with sizes left it keeps the image.
const releaseImages = (card: Element): void =>
  card
    .querySelectorAll('img[srcset]')
    .forEach((image) =>
      ['sizes', 'srcset', 'src'].forEach((name) => image.removeAttribute(name)),
    );

// The last height of each post's card. Coming back to a feed starts from these,
// so it has its full height at once and only mounts the cards in reach. Keyed
// by the post the query cache holds, so a height lives as long as its feed.
const heights = new WeakMap<Post, number>();

interface UseFeedCardWindowProps {
  post: Post | undefined;
  isEnabled: boolean;
}

interface UseFeedCardWindow {
  /** The height to hold while the card is out of the window. */
  heldHeight: number | undefined;
  windowRef: (node?: Element | null) => void;
}

/**
 * Tells a card far from the viewport to give up its content and hold its
 * height instead, so a long scroll does not keep every card it passed.
 * `windowRef` goes on whichever element is standing: the card or its holder.
 */
export const useFeedCardWindow = ({
  post,
  isEnabled: isWindowed,
}: UseFeedCardWindowProps): UseFeedCardWindow => {
  const isEnabled = isWindowed && !!post;
  const [heldHeight, setHeldHeight] = useState(() =>
    isEnabled ? heights.get(post) : undefined,
  );
  const windowedPostRef = useRef<Post>(undefined);
  windowedPostRef.current = isEnabled ? post : undefined;
  const nodeRef = useRef<Element | null>(null);
  const stopRef = useRef<() => void>(undefined);

  const watch = useCallback(() => {
    stopRef.current?.();
    stopRef.current = undefined;
    if (!isEnabled || !nodeRef.current) {
      return;
    }
    stopRef.current = observe(
      nodeRef.current,
      (isNear, { target, boundingClientRect }) => {
        if (isNear) {
          setHeldHeight(undefined);
          return;
        }
        // No height means the whole feed is hidden, not that the card is far.
        if (
          !boundingClientRect.height ||
          target.contains(document.activeElement)
        ) {
          return;
        }
        // Forgotten first, so letting the card go does not measure it again:
        // with many cards going at once, each would force a layout.
        nodeRef.current = null;
        releaseImages(target);
        if (windowedPostRef.current) {
          heights.set(windowedPostRef.current, boundingClientRect.height);
        }
        setHeldHeight(boundingClientRect.height);
      },
      { rootMargin: WINDOW_MARGIN },
      true,
    );
  }, [isEnabled]);

  const watchRef = useRef(watch);

  useEffect(() => {
    watchRef.current = watch;
    watch();
    return () => stopRef.current?.();
  }, [watch]);

  const windowRef = useCallback((node?: Element | null) => {
    // The element is still in the document when its ref is taken away.
    if (!node && windowedPostRef.current) {
      const height = nodeRef.current?.getBoundingClientRect().height;
      if (height) {
        heights.set(windowedPostRef.current, height);
      }
    }
    nodeRef.current = node ?? null;
    watchRef.current();
  }, []);

  return { heldHeight: isEnabled ? heldHeight : undefined, windowRef };
};
