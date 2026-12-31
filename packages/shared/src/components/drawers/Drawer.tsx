import type {
  ForwardedRef,
  HTMLAttributes,
  ReactElement,
  ReactNode,
} from 'react';
import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import classNames from 'classnames';
import { inertOthers } from 'aria-hidden';
import useDebounceFn from '../../hooks/useDebounceFn';
import ConditionalWrapper from '../ConditionalWrapper';
import { ButtonVariant } from '../buttons/common';
import { Button } from '../buttons/Button';
import { ShellSquare } from '../shell/ShellSquare';
import { MiniCloseIcon } from '../icons';
import { IconSize } from '../Icon';
import { RootPortal } from '../tooltips/Portal';
import { isPageZoomed } from '../../lib/func';
import { useVisualViewport } from '../../hooks/utils/useVisualViewport';
import { motion } from '../shell/constants';
import { attachSheetDrag } from '../shell/sheetDrag';

export type PopupEventType =
  | MouseEvent
  | KeyboardEvent
  | MessageEvent
  | React.MouseEvent
  | React.KeyboardEvent;

export type PopupCloseFunc = (e: PopupEventType) => void;

export enum DrawerPosition {
  Bottom = 'bottom',
  Top = 'top',
  Left = 'left',
  Right = 'right',
}

interface ClassName {
  overlay?: string;
  drawer?: string;
  close?: string;
  title?: string;
  wrapper?: string;
}

export interface DrawerProps
  extends
    Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'title'>,
    Pick<ReactModal.Props, 'onAfterOpen' | 'onAfterClose'> {
  children: ReactNode;
  className?: ClassName;
  position?: DrawerPosition;
  closeOnOutsideClick?: boolean;
  isFullScreen?: boolean;
  isClosing?: boolean;
  title?: ReactNode;
  onClose: PopupCloseFunc;
  displayCloseButton?: boolean;
  appendOnRoot?: boolean;
  instantOpen?: boolean;
  /** Whether a bottom sheet grows to the top when it's pulled up. */
  canExpand?: boolean;
}

export interface DrawerOnMobileProps {
  isDrawerOnMobile?: boolean;
  drawerProps?: Omit<DrawerProps, 'children' | 'onClose'>;
}

// Drawers can stack; the page unlocks only when the last one leaves.
let scrollLockCount = 0;
let previousHtmlOverflow = '';
let lockedScrollY = 0;

// Escape must close only the top-most drawer of a stack.
const drawerStack: symbol[] = [];

// The page behind an open drawer is inert; every open panel stays live so a
// drawer opened from inside another keeps both reachable, and anything
// portaled later (a menu inside the sheet) is never touched. What must
// stay reachable above a sheet (the toast and its Undo) opts out.
const openPanels: HTMLElement[] = [];
let undoInert: () => void = () => undefined;
const syncInert = () => {
  undoInert();
  undoInert = openPanels.length
    ? inertOthers([
        ...openPanels,
        ...Array.from(
          document.querySelectorAll<HTMLElement>('[data-inert-exempt]'),
        ),
      ])
    : () => undefined;
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const drawerPositionToClassName: Record<DrawerPosition, string> = {
  [DrawerPosition.Bottom]: 'bottom-0 rounded-t-16',
  [DrawerPosition.Top]: 'top-0 rounded-b-16',
  [DrawerPosition.Left]: 'left-0 rounded-r-16',
  [DrawerPosition.Right]: 'right-0 rounded-l-16',
};

const animatePositionClassName: Record<DrawerPosition, string> = {
  [DrawerPosition.Bottom]: 'translate-y-full',
  [DrawerPosition.Top]: '-translate-y-full',
  [DrawerPosition.Left]: '-translate-x-full',
  [DrawerPosition.Right]: 'translate-x-full',
};

function BaseDrawer({
  children,
  className = {},
  position = DrawerPosition.Bottom,
  closeOnOutsideClick = true,
  isFullScreen = false,
  isClosing = false,
  title,
  onClose,
  displayCloseButton,
  onAfterOpen,
  onAfterClose,
  instantOpen = false,
  canExpand = true,
  ...props
}: DrawerProps): ReactElement {
  const container = useRef<HTMLDivElement | null>(null);
  const body = useRef<HTMLDivElement | null>(null);
  const stackToken = useRef(Symbol('drawer'));
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isSheet = position === DrawerPosition.Bottom && !isFullScreen;
  // Sheets follow the visual viewport too: a field inside one raises the
  // keyboard, and the sheet has to stay above it.
  const { height: viewportHeight, offsetTop } = useVisualViewport(
    isFullScreen || isSheet,
  );
  // safeArea.css owns the top offset (an opaque `body::before` covers the
  // status bar), so the viewport offset goes through its variable rather
  // than an inline `top`. Height stays 100vh so the cover reaches the
  // keyboard even mid-pan.
  const overlayKeyboardStyle = (() => {
    if (!viewportHeight) {
      return undefined;
    }
    if (isFullScreen) {
      return {
        '--safe-area-top-offset': `${offsetTop ?? 0}px`,
        height: '100vh',
      } as React.CSSProperties;
    }
    if (isSheet) {
      // The overlay is the visual viewport, so bottom-0 is above the
      // keyboard and a sheet at full height ends above it too. safeArea.css
      // starts it below the status bar in the wrappers, so that inset comes
      // off the height or the sheet ends below the screen.
      return {
        '--safe-area-top-offset': `${offsetTop ?? 0}px`,
        '--sheet-viewport-height': `${viewportHeight}px`,
      } as React.CSSProperties;
    }
    return undefined;
  })();
  // Only the wrapper tracks the visual viewport. --keyboard-inset lets
  // content cancel the safe-area-inset-bottom WKWebView keeps reporting
  // while the keyboard covers the home indicator.
  const wrapperKeyboardStyle =
    isFullScreen && viewportHeight
      ? ({
          '--drawer-viewport-height': `${viewportHeight}px`,
          '--keyboard-inset': `${Math.max(
            0,
            (globalThis.window?.innerHeight ?? 0) - viewportHeight,
          )}px`,
        } as React.CSSProperties)
      : undefined;
  const [hasAnimated, setHasAnimated] = useState(instantOpen);
  const [animate] = useDebounceFn(() => setHasAnimated(true), 1);
  const classes = className?.drawer ?? 'px-4 py-3';
  const isAnimating = !hasAnimated || isClosing;
  useEffect(() => {
    const panel = container.current;
    if (!isSheet || !panel) {
      return undefined;
    }

    return attachSheetDrag(
      panel,
      (event) => onCloseRef.current(event as unknown as PopupEventType),
      { scroller: () => body.current, canExpand },
    );
  }, [canExpand, isSheet]);

  useEffect(() => {
    onAfterOpen?.();
    return () => {
      onAfterClose?.();
    };
  }, [onAfterClose, onAfterOpen]);

  useEffect(() => {
    const token = stackToken.current;
    const panel = container.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    drawerStack.push(token);
    if (panel) {
      openPanels.push(panel);
      syncInert();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || drawerStack[drawerStack.length - 1] !== token) {
        return;
      }
      e.stopPropagation();
      onCloseRef.current(e);
    };
    document.addEventListener('keydown', onKeyDown);

    if (!container.current?.contains(document.activeElement)) {
      container.current?.focus();
    }

    return () => {
      drawerStack.splice(drawerStack.indexOf(token), 1);
      if (panel) {
        openPanels.splice(openPanels.indexOf(panel), 1);
        syncInert();
      }
      document.removeEventListener('keydown', onKeyDown);
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  // A sheet locks the page too: the scrim says the page is not for now,
  // and WebKit would otherwise scroll it under a finger on the sheet.
  const locksPage = isFullScreen || isSheet;

  useEffect(() => {
    if (!locksPage) {
      return undefined;
    }

    // <html> is the page's actual scroller — body-level `overflow: hidden`
    // alone never reaches the viewport.
    if (scrollLockCount === 0) {
      previousHtmlOverflow = document.documentElement.style.overflow;
      // WebKit's keyboard reveal scroll ignores `overflow: hidden`; pinning
      // the body removes the scrollable range so the page cannot move at all.
      lockedScrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${lockedScrollY}px`;
      document.body.style.left = '0';
      document.body.style.right = '0';
    }
    scrollLockCount += 1;
    document.body.classList.add('hidden-scrollbar');
    document.documentElement.style.overflow = 'hidden';
    // A drag that runs off the end of a list inside the drawer reaches the
    // page, and iOS Safari answered it with pull-to-refresh: the page
    // reloaded under an open search.
    document.documentElement.style.overscrollBehavior = 'none';

    return () => {
      scrollLockCount -= 1;
      if (scrollLockCount > 0) {
        return;
      }
      document.body.classList.remove('hidden-scrollbar');
      document.documentElement.style.removeProperty('overscroll-behavior');
      document.body.style.removeProperty('position');
      document.body.style.removeProperty('top');
      document.body.style.removeProperty('left');
      document.body.style.removeProperty('right');
      if (previousHtmlOverflow) {
        document.documentElement.style.overflow = previousHtmlOverflow;
      } else {
        document.documentElement.style.removeProperty('overflow');
      }
      if (lockedScrollY) {
        window.scrollTo(0, lockedScrollY);
      }
    };
  }, [locksPage]);

  // WKWebView extends the scroll range by the keyboard inset and pans to
  // reveal the focused input, a native scroll the body pin cannot stop.
  // Undoing it is safe: the wrapper already keeps the caret above the
  // keyboard.
  useEffect(() => {
    if (!isFullScreen) {
      return undefined;
    }

    const undoPan = () => {
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
    };
    // Touch pans reach the native scroller even from unscrollable content;
    // block them unless an inner scroller (textarea, drawer body) owns them.
    const onTouchMove = (e: TouchEvent) => {
      if (isPageZoomed()) {
        return;
      }
      let el = e.target as HTMLElement | null;
      while (el && el !== e.currentTarget) {
        if (el.scrollHeight > el.clientHeight) {
          const { overflowY } = getComputedStyle(el);
          if (overflowY === 'auto' || overflowY === 'scroll') {
            return;
          }
        }
        el = el.parentElement;
      }
      e.preventDefault();
    };

    const overlay = container.current?.parentElement;
    window.addEventListener('scroll', undoPan);
    window.visualViewport?.addEventListener('scroll', undoPan);
    window.visualViewport?.addEventListener('resize', undoPan);
    overlay?.addEventListener('touchmove', onTouchMove, { passive: false });

    return () => {
      window.removeEventListener('scroll', undoPan);
      window.visualViewport?.removeEventListener('scroll', undoPan);
      window.visualViewport?.removeEventListener('resize', undoPan);
      overlay?.removeEventListener('touchmove', onTouchMove);
    };
  }, [isFullScreen]);

  const trapFocus = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !container.current) {
      return;
    }
    const focusable = Array.from(
      container.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    );
    if (!focusable.length) {
      e.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === container.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    e.stopPropagation();

    // Not a `contains` check: portaled children (dropdowns, popovers) live
    // under document.body, yet React bubbles their clicks to this handler.
    if (closeOnOutsideClick && hasAnimated && e.target === e.currentTarget) {
      onClose(e.nativeEvent);
    }
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
    <div
      className={classNames(
        'shell-sheet-overlay fixed z-modal',
        isFullScreen
          ? 'inset-x-0 top-0 h-full bg-background-default'
          : 'inset-0 bg-overlay-quaternary-onion',
        isSheet &&
          'h-[calc(var(--sheet-viewport-height)_-_var(--safe-area-top,0px))]',
        className?.overlay,
        isAnimating && 'opacity-0',
      )}
      style={overlayKeyboardStyle}
      onClick={handleOverlayClick}
    >
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        {...props}
        role="dialog"
        aria-modal="true"
        aria-label={
          props['aria-label'] ?? (typeof title === 'string' ? title : undefined)
        }
        tabIndex={-1}
        onKeyDown={trapFocus}
        // The height below beats `inset-0`'s bottom edge only while this
        // variable is set; without it the calc is invalid and `inset-0` wins.
        style={wrapperKeyboardStyle}
        data-closing={isClosing || undefined}
        className={classNames(
          'shell-sheet-panel absolute flex w-full flex-col overscroll-contain bg-background-default focus:outline-none',
          isFullScreen
            ? 'inset-0 h-[calc(var(--drawer-viewport-height)_-_var(--safe-area-top,0px))]'
            : 'max-h-[calc(100%-5rem)]',
          !isFullScreen && drawerPositionToClassName[position],
          isAnimating && animatePositionClassName[position],
          // A sheet is a header, a scroller and a foot, so a row pinned
          // inside the scroller reaches the panel's edges; the other
          // drawers scroll as one and pad themselves.
          isSheet ? 'overflow-hidden' : 'drawer-padding overflow-y-auto',
          !isSheet && !title && 'px-4 pt-3',
          className?.wrapper,
        )}
        ref={(node) => {
          container.current = node;

          if (!node || hasAnimated) {
            return;
          }

          animate();
        }}
      >
        {isSheet && (
          <div
            aria-hidden
            className="shell-sheet-grab flex shrink-0 justify-center pb-1 pt-3"
          >
            <span className="h-1 w-9 rounded-2 bg-border-subtlest-secondary" />
          </div>
        )}
        {title && (
          <h3
            className={classNames(
              'flex shrink-0 flex-row items-center font-bold typo-title3',
              isSheet
                ? 'gap-2 py-1 pl-4 pr-2'
                : 'border-b border-border-subtlest-tertiary p-4',
              className?.title,
            )}
          >
            {isSheet ? (
              <span className="min-w-0 flex-1 truncate">{title}</span>
            ) : (
              title
            )}
            {/* The grabber says "drag"; the X says "close" to those who
                never swipe a sheet. */}
            {isSheet && (
              <ShellSquare
                aria-label="Close"
                onClick={(e: React.MouseEvent) => onClose(e.nativeEvent)}
              >
                <MiniCloseIcon size={IconSize.Small} />
              </ShellSquare>
            )}
          </h3>
        )}
        {isSheet ? (
          <>
            <div
              ref={body}
              className={classNames(
                'flex min-h-0 w-full flex-1 flex-col overflow-y-auto overscroll-contain',
                title ? classes : (className?.drawer ?? 'px-4'),
              )}
            >
              {children}
            </div>
            <div
              aria-hidden
              className="h-[max(env(safe-area-inset-bottom,0.75rem),0.75rem)] shrink-0"
            />
          </>
        ) : (
          <ConditionalWrapper
            condition={!!title}
            wrapper={(component) => (
              <div className={classNames(classes, 'flex w-full flex-col')}>
                {component}
              </div>
            )}
          >
            {children}
          </ConditionalWrapper>
        )}
        {displayCloseButton && !isSheet && (
          <div
            className={classNames(
              'sticky -bottom-3 bg-background-default',
              className?.close,
            )}
          >
            <Button
              variant={ButtonVariant.Float}
              className="mt-3 w-full"
              onClick={(e: React.MouseEvent) => onClose(e.nativeEvent)}
            >
              Close
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export interface DrawerWrapperProps extends Omit<DrawerProps, 'isClosing'> {
  isOpen: boolean;
}

const ANIMATION_MS = motion.exit;

export interface DrawerRef {
  onClose(): void;
}

function AnimatedDrawer(
  { isOpen, onClose, appendOnRoot, ...props }: DrawerWrapperProps,
  ref: ForwardedRef<DrawerRef>,
): ReactElement | null {
  const [isClosing, setIsClosing] = useState(false);
  const [debounceClosing] = useDebounceFn<PopupEventType>((e) => {
    setIsClosing(false);
    // `onClosing`, the only caller, always forwards the event.
    onClose?.(e as PopupEventType);
  }, ANIMATION_MS);

  const onClosing = (e?: PopupEventType) => {
    setIsClosing(true);
    debounceClosing(e);
  };

  useImperativeHandle(ref, () => ({ onClose: onClosing }));

  if (!isOpen) {
    return null;
  }

  return (
    <ConditionalWrapper
      condition={appendOnRoot ?? false}
      wrapper={(component) => <RootPortal>{component}</RootPortal>}
    >
      <BaseDrawer {...props} isClosing={isClosing} onClose={onClosing} />
    </ConditionalWrapper>
  );
}

export const Drawer = React.forwardRef(AnimatedDrawer);
