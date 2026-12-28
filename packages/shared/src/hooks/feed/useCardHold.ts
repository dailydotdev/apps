import type { HTMLAttributes, RefObject, SyntheticEvent } from 'react';
import { createContext, useRef } from 'react';
import { useIsPhone } from '../useViewSize';
import { useIsStandaloneApp } from '../utils/useIsStandaloneApp';
import { useTouchLongPress } from '../useTouchLongPress';
import { HapticStyle, playHaptic } from '../../lib/nativeBridge';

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
  isHoldable: boolean;
  holdProps?: CardHoldProps;
}

// A finger held on a card opens its post menu. Only in the installed app: in
// a browser tab a held link is the browser's own menu.
export const useCardHold = (): UseCardHold => {
  const menuRef = useRef<OpenCardMenu | null>(null);
  const isHeld = useRef(false);
  const isPhone = useIsPhone();
  const isApp = useIsStandaloneApp();
  const isHoldable = isPhone && isApp;
  const { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel } =
    useTouchLongPress<null>({
      enabled: isHoldable,
      // The card's own class does it, without restyling the page per touch.
      suppressTextSelection: false,
      onLongPress: () => {
        if (!menuRef.current) {
          return;
        }
        isHeld.current = true;
        playHaptic(HapticStyle.Medium);
        menuRef.current();
      },
    });

  if (!isHoldable) {
    return { menuRef, isHoldable };
  }

  // Lifting the finger after a hold must not also open the post.
  const swallow = (event: SyntheticEvent) => {
    if (!isHeld.current) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    menuRef,
    isHoldable,
    holdProps: {
      onTouchStart: (event) => {
        isHeld.current = false;
        if (event.touches.length > 1) {
          onTouchCancel();
          return;
        }
        onTouchStart(event, null);
      },
      onTouchMove,
      onTouchEnd: (event) => {
        onTouchEnd();
        swallow(event);
      },
      onTouchCancel,
      onClickCapture: swallow,
      onContextMenu: (event) => event.preventDefault(),
    },
  };
};
