import type {
  HTMLAttributes,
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
export const useCardHold = (): UseCardHold => {
  const menuRef = useRef<OpenCardMenu | null>(null);
  const isHeld = useRef(false);
  const stopWatchingScroll = useRef<() => void>(undefined);
  const press = useTouchLongPress<null>({
    enabled: true,
    // The card's own class does it, without restyling the page per touch.
    suppressTextSelection: false,
    onLongPress: () => {
      stopWatchingScroll.current?.();
      if (!menuRef.current) {
        return;
      }
      isHeld.current = true;
      playHaptic(HapticStyle.Medium);
      menuRef.current();
    },
  });

  useEffect(() => () => stopWatchingScroll.current?.(), []);

  const cancel = () => {
    stopWatchingScroll.current?.();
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
    // A finger that stops a moving feed rests on a card without holding it.
    window.addEventListener('scroll', cancel, { passive: true });
    stopWatchingScroll.current = () =>
      window.removeEventListener('scroll', cancel);
    press.onTouchStart(event, null);
  };

  return {
    menuRef,
    holdProps: {
      onTouchStart,
      onTouchMove: press.onTouchMove,
      onTouchEnd: (event) => {
        cancel();
        swallow(event);
      },
      onTouchCancel: cancel,
      onClickCapture: swallow,
      onContextMenu: (event) => {
        if (menuRef.current && isOnCard(event) && isPhoneApp()) {
          event.preventDefault();
        }
      },
    },
  };
};
