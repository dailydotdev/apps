import * as React from 'react';
import * as RadixPrimitive from '@radix-ui/react-tooltip';
import { Slot } from '@radix-ui/react-slot';
import type { ReactNode } from 'react';
import type {
  TooltipContentProps,
  TooltipProviderProps,
  TooltipProps as RadixTooltipProps,
} from '@radix-ui/react-tooltip';
import classNames from 'classnames';
import {
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import styles from './styles.module.css';
import { useRequestProtocol } from '../../hooks/useRequestProtocol';
import { getCompanionWrapper } from '../../lib/extension';
import { isNullOrUndefined } from '../../lib/func';

export type TooltipProps = TooltipProviderProps &
  Omit<TooltipContentProps, 'content'> &
  Pick<RadixTooltipProps, 'open'> & {
    appendTo?: Element | DocumentFragment;
    content: ReactNode;
    visible?: boolean;
    enableMobileClick?: boolean;
    // Arrow is off by default for a cleaner look (Linear/ChatGPT style). Opt in
    // when the anchor is ambiguous.
    showArrow?: boolean;
  };
const triggerEvents = [
  'onPointerMove',
  'onPointerLeave',
  'onPointerDown',
  'onFocus',
  'onBlur',
] as const;

type TriggerEvent = (typeof triggerEvents)[number] | 'onClick';
type TriggerHandler = (event: React.SyntheticEvent) => void;
type TriggerHandlers = Partial<Record<TriggerEvent, TriggerHandler>>;
type TriggerState = { 'data-state'?: string; 'aria-describedby'?: string };

// What a pointer or a keyboard does first to a trigger it is about to open.
const armingEvents = new Set<TriggerEvent>([
  'onPointerMove',
  'onPointerDown',
  'onFocus',
]);

const isTouchMove = (name: TriggerEvent, event: React.SyntheticEvent) =>
  name === 'onPointerMove' &&
  (event as React.PointerEvent).pointerType === 'touch';

type TriggerBridgeProps = TriggerHandlers &
  TriggerState & {
    element: HTMLElement;
    onRender: (handlers: TriggerHandlers) => void;
    onStateChange: (state: TriggerState) => void;
  };

/**
 * Stands in for the trigger inside Radix: it renders nothing, reports the real
 * element as its own, and hands what Radix wants on the trigger to `Tooltip`,
 * which owns that element.
 */
const TriggerBridge = React.forwardRef<HTMLElement, TriggerBridgeProps>(
  function TriggerBridge(
    {
      element,
      onRender,
      onStateChange,
      'data-state': dataState,
      'aria-describedby': describedBy,
      ...handlers
    },
    ref,
  ) {
    useImperativeHandle(ref, () => element, [element]);

    React.useLayoutEffect(() => {
      onRender(handlers);
    });

    React.useLayoutEffect(() => {
      onStateChange({
        'data-state': dataState,
        'aria-describedby': describedBy,
      });
    }, [dataState, describedBy, onStateChange]);

    return null;
  },
);

type TooltipPopupProps = Omit<
  TooltipProps,
  'visible' | 'enableMobileClick' | 'children' | 'open'
> &
  Pick<TriggerBridgeProps, 'element' | 'onRender' | 'onStateChange'> & {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  };

const TooltipPopup = ({
  content,
  appendTo,
  delayDuration,
  className,
  showArrow,
  open,
  onOpenChange,
  element,
  onRender,
  onStateChange,
  ...props
}: TooltipPopupProps) => {
  const { isCompanion } = useRequestProtocol();
  const container = isCompanion ? getCompanionWrapper() : appendTo;

  return (
    <RadixPrimitive.Provider delayDuration={delayDuration}>
      <RadixPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <RadixPrimitive.Trigger asChild>
          <TriggerBridge
            element={element}
            onRender={onRender}
            onStateChange={onStateChange}
          />
        </RadixPrimitive.Trigger>
        <RadixPrimitive.Portal
          container={container || globalThis?.document?.body}
        >
          <RadixPrimitive.Content
            // The default `flex items-center gap-1.5` lays out simple content
            // (leading icon + label + trailing shortcut). Full-bleed custom
            // tooltips pass a single self-contained child and override the
            // surface via className; the flex wrapper is a no-op around one item.
            className={classNames(
              styles.TooltipContent,
              'z-tooltip flex min-w-0 max-w-[18rem] items-center gap-1.5 whitespace-normal break-words rounded-8 border border-border-subtlest-tertiary bg-background-subtle px-2 py-1 font-medium text-text-primary shadow-2 typo-caption1 [&>*]:min-w-0 [&>*]:whitespace-normal [&>*]:break-words',
              className,
            )}
            sideOffset={5}
            collisionPadding={{ top: 75 }}
            {...props}
          >
            {content}
            {showArrow && (
              <RadixPrimitive.Arrow className="TooltipArrow fill-background-subtle" />
            )}
          </RadixPrimitive.Content>
        </RadixPrimitive.Portal>
      </RadixPrimitive.Root>
    </RadixPrimitive.Provider>
  );
};

/**
 * Pages show hundreds of tooltip triggers and open a few, so Radix mounts for
 * a trigger on the first event that could open it. That event is replayed once
 * Radix is there.
 */
export function Tooltip({
  children,
  content,
  visible = true,
  delayDuration = 200,
  enableMobileClick,
  open: controlledOpen,
  showArrow = false,
  ...props
}: TooltipProps) {
  const [open, setOpen] = useState(false);
  // Set once the tooltip is armed, and from then on when the trigger remounts.
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [triggerState, setTriggerState] = useState<TriggerState>({
    'data-state': 'closed',
  });
  const elementRef = useRef<HTMLElement | null>(null);
  const isArmed = useRef(false);
  const radixHandlers = useRef<TriggerHandlers | null>(null);
  const pendingEvents = useRef<[TriggerEvent, React.SyntheticEvent][]>([]);

  const triggerRef = useCallback((node: HTMLElement | null) => {
    if (!node) {
      return;
    }

    elementRef.current = node;
    if (isArmed.current) {
      setElement(node);
    }
  }, []);

  const arm = useCallback(() => {
    isArmed.current = true;
    setElement(elementRef.current);
  }, []);

  const isControlled = !isNullOrUndefined(controlledOpen);
  React.useLayoutEffect(() => {
    if (isControlled && visible) {
      arm();
    }
  }, [isControlled, visible, arm]);

  const handlers = useMemo(
    () =>
      Object.fromEntries(
        triggerEvents.map((name): [TriggerEvent, TriggerHandler] => [
          name,
          (event) => {
            if (radixHandlers.current) {
              radixHandlers.current[name]?.(event);
              return;
            }

            const isArming =
              armingEvents.has(name) && !isTouchMove(name, event);
            if (!isArming && !pendingEvents.current.length) {
              return;
            }

            pendingEvents.current.push([name, event]);
            arm();
          },
        ]),
      ) as TriggerHandlers,
    [arm],
  );

  const onRender = useCallback((current: TriggerHandlers) => {
    radixHandlers.current = current;
    pendingEvents.current
      .splice(0)
      .forEach(([name, event]) => current[name]?.(event));
  }, []);

  if (!visible) {
    return children;
  }

  return (
    <>
      <Slot
        ref={triggerRef}
        aria-label={typeof content === 'string' ? content : undefined}
        {...triggerState}
        {...handlers}
        onMouseUp={(e: React.MouseEvent) =>
          (e.currentTarget as HTMLElement).blur()
        }
        onClick={(event) => {
          if (enableMobileClick) {
            arm();
            setOpen(true);
          }
          radixHandlers.current?.onClick?.(event);
        }}
      >
        {children}
      </Slot>
      {!!element && (
        <TooltipPopup
          {...props}
          content={content}
          delayDuration={delayDuration}
          showArrow={showArrow}
          open={controlledOpen ?? open}
          onOpenChange={setOpen}
          element={element}
          onRender={onRender}
          onStateChange={setTriggerState}
        />
      )}
    </>
  );
}
