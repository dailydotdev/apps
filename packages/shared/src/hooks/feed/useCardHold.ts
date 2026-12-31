import type {
  HTMLAttributes,
  MouseEvent,
  RefObject,
  SyntheticEvent,
  TouchEvent,
} from 'react';
import { createContext, useEffect, useRef } from 'react';
import { useTouchLongPress } from '../useTouchLongPress';
import { isAndroidNative, isIOSNative, isPWA } from '../../lib/func';
import { HapticStyle, playHaptic } from '../../lib/nativeBridge';
import { phone } from '../../styles/media';

type OpenCardMenu = () => void;

const moveTolerance = 10;

// The post menu inside a card puts its opener here; a card without a menu
// (an ad) leaves it empty and a hold does nothing.
export const CardMenuContext =
  createContext<RefObject<OpenCardMenu | null> | null>(null);

type CardHoldProps = Pick<
  HTMLAttributes<HTMLElement>,
  | 'onTouchStart'
  | 'onTouchMove'
  | 'onTouchEnd'
  | 'onTouchCancel'
  | 'onClickCapture'
  | 'onContextMenu'
>;

interface UseCardHold {
  menuRef: RefObject<OpenCardMenu | null>;
  holdProps: CardHoldProps;
}

interface UseCardHoldProps {
  // The card's own capture handler (an ad slot counts its clicks there), run
  // for every click but the one that ends a hold.
  onClickCapture?: (event: MouseEvent<HTMLDivElement>) => void;
}

// Asked at the touch rather than subscribed to: a feed mounts many cards.
const isPhoneApp = (): boolean =>
  (isIOSNative() || isAndroidNative() || isPWA()) &&
  window.matchMedia(phone.replace('@media ', '')).matches;

// The open menu is a child of the card for React wherever it is portaled, so
// its touches and clicks arrive here too.
const isOnCard = (event: SyntheticEvent): boolean =>
  event.currentTarget.contains(event.target as Node);

// A finger held on a card opens its post menu. Only in the installed app: in
// a browser tab a held link is the browser's own menu.
export const useCardHold = ({
  onClickCapture,
}: UseCardHoldProps = {}): UseCardHold => {
  const menuRef = useRef<OpenCardMenu | null>(null);
  const isHeld = useRef(false);
  const start = useRef({ x: 0, y: 0 });
  const stopWatching = useRef<() => void>(undefined);
  const press = useTouchLongPress<null>({
    enabled: true,
    // The card's own class does it, without restyling the page per touch.
    suppressTextSelection: false,
    onLongPress: () => {
      stopWatching.current?.();
      if (!menuRef.current) {
        return;
      }
      isHeld.current = true;
      playHaptic(HapticStyle.Medium);
      menuRef.current();
    },
  });

  useEffect(() => () => stopWatching.current?.(), []);

  const cancel = () => {
    stopWatching.current?.();
    press.onTouchCancel();
  };

  // Lifting the finger after a hold must not also open the post.
  const swallow = (event: SyntheticEvent) => {
    if (!isHeld.current || !isOnCard(event)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  const onTouchStart = (event: TouchEvent<HTMLElement>) => {
    if (!isOnCard(event)) {
      return;
    }
    cancel();
    isHeld.current = false;
    if (event.touches.length > 1 || !menuRef.current || !isPhoneApp()) {
      return;
    }
    const card = event.currentTarget;
    const { clientX, clientY } = event.touches[0];
    start.current = { x: clientX, y: clientY };
    // A finger that stops a moving feed, or a moving row of cards inside the
    // page, rests on a card without holding it.
    const options = { passive: true, capture: true };
    window.addEventListener('scroll', cancel, options);
    stopWatching.current = () => {
      window.removeEventListener('scroll', cancel, options);
      card.removeAttribute('data-holding');
    };
    // The card sinks under the finger until its menu opens (shell.css).
    card.setAttribute('data-holding', 'true');
    press.onTouchStart(event, null);
  };

  const onTouchMove = (event: TouchEvent<HTMLElement>) => {
    const { clientX, clientY } = event.touches[0];
    if (
      Math.abs(clientX - start.current.x) > moveTolerance ||
      Math.abs(clientY - start.current.y) > moveTolerance
    ) {
      cancel();
    }
  };

  return {
    menuRef,
    holdProps: {
      onTouchStart,
      onTouchMove,
      onTouchEnd: (event) => {
        cancel();
        swallow(event);
      },
      onTouchCancel: cancel,
      onClickCapture: (event) => {
        swallow(event);
        if (!event.isPropagationStopped()) {
          onClickCapture?.(event as MouseEvent<HTMLDivElement>);
        }
      },
      onContextMenu: (event) => {
        if (menuRef.current && isOnCard(event) && isPhoneApp()) {
          event.preventDefault();
        }
      },
    },
  };
};
