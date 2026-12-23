import { useCallback, useEffect, useRef, useState } from 'react';
import { observe } from 'react-intersection-observer';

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

interface UseFeedCardWindowProps {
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
  isEnabled,
}: UseFeedCardWindowProps): UseFeedCardWindow => {
  const [heldHeight, setHeldHeight] = useState<number>();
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
        releaseImages(target);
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
    nodeRef.current = node ?? null;
    watchRef.current();
  }, []);

  return { heldHeight: isEnabled ? heldHeight : undefined, windowRef };
};
